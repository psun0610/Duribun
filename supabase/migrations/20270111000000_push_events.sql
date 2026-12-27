-- PUSH-01 v1.1. Keep the event log independent of delivery: even when
-- notifications are off, the recipient's unread markers are still available.
create table duribun.push_settings (
  recipient uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  kinds smallint[] not null default '{1,2,3,4}' check (kinds <@ '{1,2,3,4,5,6}'::smallint[]),
  viewing_until timestamptz
);
create table duribun.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default clock_timestamp()
);
create index push_devices on duribun.push_subscriptions(recipient);

create table duribun.push_events (
  id uuid primary key default gen_random_uuid(),
  space uuid not null references public.couples(id) on delete cascade,
  recipient uuid not null,
  actor uuid,
  kind smallint not null check (kind between 1 and 7),
  target uuid,
  revision integer,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  cancelled_at timestamptz,
  foreign key (space,recipient) references public.couple_members(couple_id,user_id) on delete cascade,
  foreign key (space,actor) references public.couple_members(couple_id,user_id) on delete cascade,
  check (kind=6 or (actor is not null and actor<>recipient))
);
create index push_unread on duribun.push_events(recipient,created_at desc)
  where read_at is null and cancelled_at is null;
create index push_pending_target on duribun.push_events(space,target,kind) where cancelled_at is null;

-- Keep one marker per milestone even if the event is later removed.
create table duribun.push_firsts (
  space uuid references public.couples(id) on delete cascade,
  kind smallint check(kind in (1,2,3,5)),
  subject text,
  primary key (space,kind,subject)
);
alter table duribun.push_events enable row level security;
alter table duribun.push_firsts enable row level security;
alter table duribun.push_settings enable row level security;
alter table duribun.push_subscriptions enable row level security;
revoke all on duribun.push_events,duribun.push_firsts,duribun.push_settings,duribun.push_subscriptions
  from public,anon,authenticated,service_role;

-- Same venue identity as award_activity, including a re-registered candidate.
create function duribun.push_venue(p duribun.entries)
returns text language sql stable set search_path='' as $$
  select encode(sha256(convert_to(p.couple_id::text || ':' ||
    case when p.provider_place_id is not null then 'id:' || p.provider_place_id
    else lower(regexp_replace(jsonb_build_array(p.name,p.address)::text,'[[:space:]]+','','g')) end,
    'UTF8')),'hex')
$$;

-- A migration must never notify about pre-existing picks or review edits.
insert into duribun.push_firsts
select cp.couple_id,k.kind,duribun.push_venue(cp)
from duribun.entries cp cross join (values(1),(5)) k(kind)
where (select count(*) from duribun.interests i where i.place=cp.id)
    >= case when k.kind=1 then 2 else 1 end
on conflict do nothing;
insert into duribun.push_firsts
select cp.couple_id,k.kind,cp.id::text
from public.couple_places cp cross join (values(2),(3)) k(kind)
where (select count(*) from (
  select r.author_id from public.reviews r where r.couple_place_id=cp.id and not r.incomplete
  union select v.actor from duribun.review_versions v where v.place=cp.id
) authors) >= k.kind-1;

-- target_date is the actual anniversary, not the day of the reminder.
-- Day 1 is started_on. Postgres clips Feb 29 to Feb 28 in non-leap years.
create function duribun.push_anniversary(started_on date,target_date date)
returns integer language sql immutable strict set search_path='' as $$
  select case when target_date=started_on+99 then 0
    when years>0 and (started_on+make_interval(years=>years))::date=target_date then years end
  from (select extract(year from target_date)::int-extract(year from started_on)::int years) d
$$;

create function duribun.push_enabled(p_recipient uuid,p_kind integer)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select from duribun.push_settings s where s.recipient=p_recipient and s.enabled
      and (p_kind=7 or p_kind=any(s.kinds))
      and (p_kind<>6 or s.viewing_until is null or s.viewing_until<=statement_timestamp())
  )
$$;

-- Used both for delivery and for opening a previous notification. Opening a
-- delivered item must still work after it was read. Delivery also checks read_at.
create function duribun.push_valid(e duribun.push_events,at_time timestamptz)
returns boolean language plpgsql stable set search_path='' as $$
begin
  if e.cancelled_at is not null or not exists(
    select from public.couples c
    join public.couple_members m on m.couple_id=c.id and m.user_id=e.recipient
    join public.couple_members a on a.couple_id=c.id and a.user_id<>m.user_id
    where c.id=e.space and (e.kind=6 or a.user_id=e.actor)
      and (c.status='active' or (e.kind=7 and c.status='disconnect_pending' and c.delete_after>at_time))
  ) then return false; end if;
  case e.kind
    when 7 then return true;
    when 4 then return exists(
      select from duribun.pair_settings p where p.space=e.space and not p.accepted
        and p.proposed_by=e.actor and p.revision=e.revision);
    when 6 then return exists(
      select from duribun.pair_settings p where p.space=e.space
        and duribun.push_anniversary(p.started_on,(e.created_at at time zone 'Asia/Seoul')::date+1)=e.revision);
    when 1,5 then return exists(
      select from public.couple_places cp where cp.id=e.target and cp.couple_id=e.space
        and cp.kind='candidate' and cp.removed_at is null
        and exists(select from duribun.interests where place=cp.id and actor=e.actor)
        and (e.kind=1)=exists(select from duribun.interests where place=cp.id and actor=e.recipient));
    when 2,3 then return exists(
      select from public.couple_places cp where cp.id=e.target and cp.couple_id=e.space
        and cp.kind='visited' and cp.removed_at is null
        and exists(select from public.reviews where couple_place_id=cp.id and author_id=e.actor and not incomplete)
        and (e.kind=3)=exists(select from public.reviews where couple_place_id=cp.id and author_id=e.recipient and not incomplete));
    else return false;
  end case;
end $$;

-- All v2 mutations already hold the couple lock. Never notify the author or
-- transport names, venue labels, review details or connection state changes.
create function duribun.push_record(p_space uuid,p_actor uuid,p_kind integer,
  p_target uuid default null,p_revision integer default null,p_subject text default null)
returns void language plpgsql set search_path='' as $$
declare
  other uuid;
begin
  select m.user_id into other from public.couple_members m
    join public.couples c on c.id=m.couple_id
    join public.couple_members a on a.couple_id=c.id and a.user_id=p_actor
    where m.couple_id=p_space and m.user_id<>p_actor
      and (c.status='active' or (p_kind=7 and c.status='disconnect_pending' and c.delete_after>clock_timestamp()));
  if not found then return; end if;
  if p_kind in (1,2,3,5) then
    insert into duribun.push_firsts values(p_space,p_kind,coalesce(p_subject,p_target::text))
      on conflict do nothing;
    if not found then return; end if;
  end if;
  insert into duribun.push_events(space,recipient,actor,kind,target,revision)
    values(p_space,other,p_actor,p_kind,p_target,p_revision);
end $$;

-- The actual interest INSERT matters. A successful register can also mean
-- an existing pick; restoring a visit does not insert another interest.
create function duribun.push_pick_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  p duribun.entries;
  t uuid;
begin
  t := case when tg_op='DELETE' then old.place else new.place end;
  select * into p from duribun.entries where id=t and kind='candidate';
  if not found then return null; end if;
  update duribun.push_events set cancelled_at=clock_timestamp()
    where space=p.couple_id and target=t and kind in (1,5) and cancelled_at is null;
  if tg_op='INSERT' then
    if exists(select from duribun.interests i where i.place=t and i.actor<>new.actor) then
      perform duribun.push_record(p.couple_id,new.actor,1,t,null,duribun.push_venue(p));
    else
      perform duribun.push_record(p.couple_id,new.actor,5,t,null,duribun.push_venue(p));
    end if;
  end if;
  return null;
end $$;
create trigger push_pick_change after insert or delete on duribun.interests
  for each row execute function duribun.push_pick_change();

create function duribun.push_place_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update duribun.push_events set cancelled_at=clock_timestamp()
    where space=old.couple_id and target=old.id and cancelled_at is null;
  return null;
end $$;
create trigger push_place_change after update of kind,removed_at on public.couple_places
  for each row when (old.kind is distinct from new.kind or old.removed_at is distinct from new.removed_at)
  execute function duribun.push_place_change();
create trigger push_place_removed after delete on public.couple_places
  for each row execute function duribun.push_place_change();

create function duribun.push_review_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  t uuid;
  s uuid;
begin
  if tg_op='UPDATE' and old.incomplete=new.incomplete then return null; end if;
  t := case when tg_op='DELETE' then old.couple_place_id else new.couple_place_id end;
  select couple_id into s from public.couple_places
    where id=t and removed_at is null and kind='visited';
  if not found then return null; end if;
  if (tg_op='DELETE' and old.incomplete) or (tg_op='INSERT' and new.incomplete) then return null; end if;
  update duribun.push_events set cancelled_at=clock_timestamp()
    where space=s and target=t and kind in (2,3) and cancelled_at is null;
  if tg_op<>'DELETE' and not new.incomplete then
    if exists(select from public.reviews r where r.couple_place_id=t and r.author_id<>new.author_id and not r.incomplete) then
      perform duribun.push_record(s,new.author_id,3,t);
    else
      perform duribun.push_record(s,new.author_id,2,t);
    end if;
  end if;
  return null;
end $$;
create trigger push_review_change after insert or update of incomplete or delete on public.reviews
  for each row execute function duribun.push_review_change();

-- Pair settings share one revision. A renamed couple is not a replacement
-- proposal. A genuine re-proposal can have exactly the same name and species.
create function duribun.push_pair_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  rev integer;
begin
  select p.revision into rev from duribun.pair_settings p where p.space=new.space;
  if new.action='pairSettings' then
    update duribun.push_events set revision=rev
      where space=new.space and kind=4 and cancelled_at is null;
  else
    update duribun.push_events set cancelled_at=clock_timestamp()
      where space=new.space and kind=4 and cancelled_at is null;
    if new.action='proposePet' then
      perform duribun.push_record(new.space,new.actor,4,null,rev);
    end if;
  end if;
  return null;
end $$;
create trigger push_pair_change after insert on duribun.receipts
  for each row when (new.action in ('pairSettings','proposePet','acceptPet'))
  execute function duribun.push_pair_change();

-- Only transitions, never duplicate disconnect/restore requests. Invalidate
-- ordinary activity in this transaction, before any future restoration.
create function duribun.push_connection_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status='disconnect_pending' then
    update duribun.push_events set cancelled_at=clock_timestamp()
      where space=new.id and kind<>7 and cancelled_at is null;
    perform duribun.push_record(new.id,new.disconnect_requested_by,7);
  elsif old.status='disconnect_pending' and new.status='active' then
    perform duribun.push_record(new.id,auth.uid(),7);
  end if;
  return null;
end $$;
create trigger push_connection_change after update of status on public.couples
  for each row when (old.status is distinct from new.status)
  execute function duribun.push_connection_change();

-- Replaced by the batch resolver in the dispatch migration. Fail closed
-- when that migration is missing or rolled back.
create function duribun.push_open(p_recipient uuid,p_id uuid)
returns jsonb language sql set search_path='' as $$ select '{}'::jsonb $$;

-- Only a server with an authenticated identity and an allowlisted Web Push
-- provider may supply endpoints. No endpoint or key is returned to a client.
create function public.push_subscribe(p_recipient uuid,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  ep text := p_input->>'endpoint';
  key_value text := p_input->>'p256dh';
  secret text := p_input->>'auth';
  device uuid;
begin
  if p_recipient is null or jsonb_typeof(p_input) is distinct from 'object'
    or p_input-array['endpoint','p256dh','auth'] <> '{}'::jsonb
    or jsonb_typeof(p_input->'endpoint') is distinct from 'string'
    or jsonb_typeof(p_input->'p256dh') is distinct from 'string'
    or jsonb_typeof(p_input->'auth') is distinct from 'string'
    or octet_length(ep) not between 16 and 2048 or ep !~ '^https://[a-zA-Z0-9.-]+/[^#[:space:]]+$'
    or key_value !~ '^[a-zA-Z0-9_-]{87}$' or secret !~ '^[a-zA-Z0-9_-]{22}$' then
    return duribun.fail('invalid');
  end if;
  perform from public.profiles where id=p_recipient for update;
  if not found then return duribun.fail('forbidden'); end if;
  insert into duribun.push_subscriptions as d(recipient,endpoint,p256dh,auth)
    values(p_recipient,ep,key_value,secret)
    on conflict(endpoint) do update set
      id=case when (d.recipient,d.p256dh,d.auth)=(excluded.recipient,excluded.p256dh,excluded.auth)
          then d.id else excluded.id end,
      recipient=excluded.recipient,p256dh=excluded.p256dh,auth=excluded.auth,updated_at=clock_timestamp()
    returning id into device;
  return jsonb_build_object('id',device);
end $$;
revoke all on function public.push_subscribe(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.push_subscribe(uuid,jsonb) to service_role;

-- Never trust user IDs, time or event recipients from a browser. Take the
-- profile lock first, matching public.v2 and serializing device/settings writes.
create function public.push_client(p_action text,p_input jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  ep text := p_input->>'endpoint';
  wanted smallint[];
  invalid jsonb := duribun.fail('invalid');
begin
  if u is null then return duribun.fail('forbidden'); end if;
  if jsonb_typeof(p_input) is distinct from 'object' or octet_length(p_input::text)>8192
    or (p_input?'endpoint' and (jsonb_typeof(p_input->'endpoint')<>'string' or octet_length(ep) not between 16 and 2048))
  then return invalid; end if;
  perform from public.profiles where id=u for update;
  if not found then return duribun.fail('forbidden'); end if;
  case p_action
    when 'state' then
      if p_input-'endpoint'<>'{}'::jsonb then return invalid; end if;
    when 'settings' then
      if p_input-array['enabled','kinds','endpoint']<>'{}'::jsonb
        or jsonb_typeof(p_input->'enabled') is distinct from 'boolean'
        or jsonb_typeof(p_input->'kinds') is distinct from 'array' then return invalid; end if;
      if exists(select from jsonb_array_elements(p_input->'kinds') k where k::text !~ '^[1-6]$')
        then return invalid; end if;
      wanted := array(select distinct k::smallint from jsonb_array_elements_text(p_input->'kinds') k order by 1);
      if cardinality(wanted)<>jsonb_array_length(p_input->'kinds') then return invalid; end if;
      insert into duribun.push_settings(recipient,enabled,kinds) values(u,(p_input->>'enabled')::boolean,wanted)
        on conflict(recipient) do update set enabled=excluded.enabled,kinds=excluded.kinds;
    when 'unsubscribe' then
      if ep is null or p_input-'endpoint'<>'{}'::jsonb then return invalid; end if;
      delete from duribun.push_subscriptions s where s.endpoint=ep and s.recipient=u;
    when 'read' then
      if p_input-array['ids','endpoint']<>'{}'::jsonb or jsonb_typeof(p_input->'ids') is distinct from 'array'
        then return invalid; end if;
      if jsonb_array_length(p_input->'ids') not between 1 and 100 then return invalid; end if;
      update duribun.push_events e set read_at=clock_timestamp()
        where e.recipient=u and e.read_at is null and e.cancelled_at is null
          and e.id in (select value::uuid from jsonb_array_elements_text(p_input->'ids'))
          and duribun.push_valid(e,clock_timestamp());
    when 'view' then
      if p_input-array['kind','active']<>'{}'::jsonb or p_input->'kind' is distinct from '6'::jsonb
        or (p_input?'active' and jsonb_typeof(p_input->'active')<>'boolean') then return invalid; end if;
      insert into duribun.push_settings(recipient,viewing_until)
        values(u,case when coalesce((p_input->>'active')::boolean,true) then clock_timestamp()+interval '60 seconds' end)
      on conflict(recipient) do update set viewing_until=excluded.viewing_until;
      return '{"ok":true}'::jsonb;
    when 'open' then
      if p_input-'id'<>'{}'::jsonb or jsonb_typeof(p_input->'id') is distinct from 'string' then return invalid; end if;
      return duribun.push_open(u,(p_input->>'id')::uuid);
    else return invalid;
  end case;
  return jsonb_build_object(
    'enabled',coalesce(s.enabled,false),
    'kinds',coalesce(s.kinds,'{1,2,3,4}'::smallint[]),
    'deviceId',(select d.id from duribun.push_subscriptions d where d.recipient=u and d.endpoint=ep),
    'unread',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,
        'target',e.target,'revision',e.revision) order by e.created_at desc,e.id)
      from duribun.push_events e
      where e.recipient=u and e.read_at is null and e.cancelled_at is null
        and duribun.push_valid(e,clock_timestamp())), '[]'::jsonb))
    from (values (1)) anchor left join duribun.push_settings s on s.recipient=u;
exception when data_exception then return invalid;
end $$;
revoke all on function public.push_client(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.push_client(text,jsonb) to authenticated;

revoke all on function duribun.push_venue(duribun.entries),duribun.push_anniversary(date,date),
  duribun.push_enabled(uuid,integer),duribun.push_valid(duribun.push_events,timestamptz),
  duribun.push_record(uuid,uuid,integer,uuid,integer,text),duribun.push_pick_change(),
  duribun.push_place_change(),duribun.push_review_change(),duribun.push_pair_change(),
  duribun.push_connection_change(),duribun.push_open(uuid,uuid)
  from public,anon,authenticated,service_role;
