-- Each shared write can have independent in-flight acknowledgements. Never
-- store record contents, original idempotency tokens or invitation codes here.
create table duribun.journal_delivery (
  space uuid not null references public.couples(id) on delete cascade,
  delivery text not null check (delivery ~ '^[0-9a-f]{64}$'),
  sender uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('state','places','picks','reviews')),
  target uuid,
  disconnecting boolean not null,
  expires_at timestamptz not null,
  retries smallint not null default 0 check (retries between 0 and 3),
  acknowledgements smallint not null default 0 check (acknowledgements between 0 and 5),
  primary key(space,delivery)
);
create index journal_delivery_expiry on duribun.journal_delivery(expires_at);
alter table duribun.journal_delivery enable row level security;
revoke all on duribun.journal_delivery from public,anon,authenticated,service_role;

-- A profile update through v2 writes its receipt after the profile row.
-- Defer the legacy fallback so direct profile edits still notify exactly once.
drop trigger journal_profile on public.profiles;
create constraint trigger journal_profile after update on public.profiles
  deferrable initially deferred for each row
  when (old.display_name is distinct from new.display_name or old.avatar_url is distinct from new.avatar_url)
  execute function duribun.broadcast_journal();

-- Preserve the existing trigger split: equip and snack have their own revision
-- protocol. Unversioned clients still understand the same changed kind/id.
create or replace function duribun.broadcast_journal()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  space_id uuid;
  journal_target uuid;
  event_kind text := 'state';
  event_id text;
begin
  if tg_table_name='receipts' then
    space_id := new.space;
    if space_id is null then return null; end if;
    case new.action
      when 'create','join','disconnect','restore','pairSettings','proposePet','acceptPet','profile' then null;
      when 'register','updatePlace','addPhoto','deletePhoto' then
        journal_target := (new.result->>'id')::uuid;
        event_kind := case when exists (
          select from public.couple_places p where p.id=journal_target and p.couple_id=space_id and p.kind='candidate'
        ) then 'picks' else 'places' end;
      when 'interest' then
        event_kind := 'picks';
        journal_target := (new.result->>'id')::uuid;
      when 'visit','undo' then
        event_kind := 'places';
        journal_target := (new.result->>'id')::uuid;
      when 'review','deleteReview' then
        event_kind := 'reviews';
        journal_target := (new.result->>'id')::uuid;
      else return null;
    end case;
    if new.action<>'create' then
      if new.action in ('disconnect','restore') then
        delete from duribun.journal_delivery where space=space_id;
      end if;
      -- Bounded opportunistic expiry, including inactive couples. No timer or cron.
      delete from duribun.journal_delivery d using (
        select space,delivery from duribun.journal_delivery
        where expires_at<=statement_timestamp() order by expires_at limit 64 for update skip locked
      ) expired where d.space=expired.space and d.delivery=expired.delivery;
      event_id := encode(sha256(convert_to(new.token::text,'UTF8')),'hex');
      insert into duribun.journal_delivery(space,delivery,sender,kind,target,disconnecting,expires_at)
        values(space_id,event_id,new.actor,event_kind,journal_target,new.action='disconnect',
          clock_timestamp()+interval '2 minutes')
        on conflict do nothing;
      -- Separate actors may reuse the same request UUID. Never replace another
      -- sender's entry; still invalidate through the original legacy path.
      if not found then event_id := null; end if;
    end if;
  elsif tg_table_name='profiles' then
    if exists(select from duribun.receipts r where r.actor=new.id
              and r.action='profile' and r.xmin=new.xmin) then return null; end if;
    select m.couple_id into space_id from public.couple_members m
      join public.couples c on c.id=m.couple_id where m.user_id=new.id and c.status='active';
  elsif tg_table_name='couples' then
    space_id := old.id;
  end if;
  if space_id is not null then
    begin
      perform realtime.send(jsonb_strip_nulls(jsonb_build_object(
        'kind',event_kind,'id',journal_target,'delivery',event_id)),
        'changed','journal:'||space_id::text,true);
    exception when others then
      -- Preserve the envelope if transport alone fails.
      raise warning 'journal change unavailable (SQLSTATE %)',sqlstate;
    end;
  end if;
  return null;
exception when others then
  raise warning 'journal delivery unavailable (SQLSTATE %)',sqlstate;
  return null;
end $$;
revoke all on function duribun.broadcast_journal() from public,anon,authenticated,service_role;

-- A signal never re-executes the mutation. Resolve the recipient and event
-- from the stored envelope under the same couple lock used by public.v2.
create function public.journal_signal(p_couple uuid,p_delivery text,p_signal text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  locked boolean;
  envelope duribun.journal_delivery;
begin
  if u is null or p_couple is null or p_delivery is null or p_delivery !~ '^[0-9a-f]{64}$'
    or p_signal is null or p_signal not in ('retry','ack') then return false; end if;
  select c.status='disconnect_pending' into locked
    from public.couples c join public.couple_members m on m.couple_id=c.id
    where c.id=p_couple and m.user_id=u and (c.status='active' or
      (c.status='disconnect_pending' and c.delete_after>clock_timestamp())) for update of c;
  if not found then return false; end if;

  update duribun.journal_delivery d
    set retries=d.retries+case when p_signal='retry' then 1 else 0 end,
        acknowledgements=d.acknowledgements+case when p_signal='ack' then 1 else 0 end
    where d.space=p_couple and d.delivery=p_delivery and d.expires_at>clock_timestamp()
      and d.disconnecting=locked
      and ((p_signal='retry' and d.sender=u and d.retries<3)
        or (p_signal='ack' and d.sender<>u and d.acknowledgements<5))
      and exists (select from public.couple_members m where m.couple_id=d.space and m.user_id=d.sender)
      and exists (select from public.couple_members m where m.couple_id=d.space and m.user_id<>d.sender)
    returning d.* into envelope;
  if not found then return false; end if;
  begin
    if p_signal='retry' then
      perform realtime.send(jsonb_strip_nulls(jsonb_build_object(
        'kind',envelope.kind,'id',envelope.target,'delivery',envelope.delivery)),
        'changed','journal:'||p_couple::text,true);
    else
      perform realtime.send(jsonb_build_object('delivery',envelope.delivery),
        'applied','journal:'||p_couple::text,true);
    end if;
    return true;
  exception when others then
    raise warning 'journal signal unavailable (SQLSTATE %)',sqlstate;
    return false;
  end;
end $$;
revoke all on function public.journal_signal(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.journal_signal(uuid,text,text) to authenticated;
