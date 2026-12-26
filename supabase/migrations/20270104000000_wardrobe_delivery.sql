-- The client retries only a notification, never a change to XP or the outfit.
-- Keep one envelope per couple. The next equip/snack supersedes it; a reconnect
-- always reads the current snapshot, including after the two-minute send window.
create table duribun.wardrobe_delivery (
  space uuid primary key references public.couples(id) on delete cascade,
  revision integer not null check (revision>0),
  sender uuid not null,
  expires_at timestamptz not null,
  retries smallint not null default 0 check (retries between 0 and 3),
  acknowledgements smallint not null default 0 check (acknowledgements between 0 and 5)
);
alter table duribun.wardrobe_delivery enable row level security;
revoke all on duribun.wardrobe_delivery from public,anon,authenticated,service_role;

-- Split only the two outfit actions from the existing receipt trigger. The
-- original journal trigger function still handles all other notifications.
create or replace trigger journal_receipt after insert on duribun.receipts
  for each row when (new.action not in ('equip','snack'))
  execute function duribun.broadcast_journal();

create function duribun.broadcast_wardrobe()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  version integer;
begin
  -- public.v2 holds the couple lock and emits one receipt per committed operation.
  insert into duribun.wardrobe_delivery(space,revision,sender,expires_at)
    select new.space,b.revision,new.actor,clock_timestamp()+interval '2 minutes'
      from duribun.growth_book b where b.space=new.space
    on conflict(space) do update set revision=excluded.revision,sender=excluded.sender,
      expires_at=excluded.expires_at,retries=0,acknowledgements=0
    returning revision into strict version;
  begin
    perform realtime.send(jsonb_build_object('kind','state','revision',version),
      'changed','journal:'||new.space::text,true);
  exception when others then
    -- Keep the envelope so a retry can recover the first notification.
    raise warning 'wardrobe broadcast unavailable (SQLSTATE %)',sqlstate;
  end;
  return null;
exception when others then
  raise warning 'wardrobe notification unavailable (SQLSTATE %)',sqlstate;
  return null;
end $$;
revoke all on function duribun.broadcast_wardrobe() from public,anon,authenticated,service_role;
create trigger wardrobe_receipt after insert on duribun.receipts
  for each row when (new.action in ('equip','snack'))
  execute function duribun.broadcast_wardrobe();

-- No direct write access to Realtime. Accept only an active member, a known
-- version and signal direction. Serialize with changes and disconnects.
create function public.wardrobe_signal(p_couple uuid,p_revision integer,p_signal text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
begin
  if u is null or p_couple is null or p_revision is null or p_revision<=0
    or p_signal is null or p_signal not in ('retry','ack') then return false; end if;
  perform 1 from public.couples c join public.couple_members m on m.couple_id=c.id
    where c.id=p_couple and c.status='active' and m.user_id=u for update of c;
  if not found then return false; end if;

  update duribun.wardrobe_delivery d
    set retries=d.retries+case when p_signal='retry' then 1 else 0 end,
        acknowledgements=d.acknowledgements+case when p_signal='ack' then 1 else 0 end
    where d.space=p_couple and d.revision=p_revision and d.expires_at>clock_timestamp()
      and ((p_signal='retry' and d.sender=u and d.retries<3)
        or (p_signal='ack' and d.sender<>u and d.acknowledgements<5))
      and exists (select from public.couple_members m where m.couple_id=d.space and m.user_id=d.sender)
      and exists (select from public.couple_members m where m.couple_id=d.space and m.user_id<>d.sender);
  if not found then return false; end if;

  -- A lost ACK can be sent again on the next matching notification.
  begin
    if p_signal='retry' then
      perform realtime.send(jsonb_build_object('kind','state','revision',p_revision),
        'changed','journal:'||p_couple::text,true);
    else
      perform realtime.send(jsonb_build_object('revision',p_revision),
        'applied','journal:'||p_couple::text,true);
    end if;
    return true;
  exception when others then
    raise warning 'wardrobe signal unavailable (SQLSTATE %)',sqlstate;
    return false;
  end;
end $$;
revoke all on function public.wardrobe_signal(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.wardrobe_signal(uuid,integer,text) to authenticated;
