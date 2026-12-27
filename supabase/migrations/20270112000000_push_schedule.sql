-- PUSH-01 v1.1. Schedule on the original activity, never on a retry/ack.
-- Private queue times use instants. The receiver's calendar is always Seoul.
alter table duribun.push_events
  add column due_at timestamptz,
  add column considered_at timestamptz,
  add column dispatch_id uuid;
create index push_events_pending on duribun.push_events(due_at,recipient)
  where considered_at is null and cancelled_at is null and due_at is not null;
create index push_events_window on duribun.push_events(recipient,space,due_at)
  where kind between 1 and 4 and due_at is not null;
create index push_events_dispatch on duribun.push_events(dispatch_id) where dispatch_id is not null;
create index push_connection_epoch on duribun.push_events(space,created_at) where kind=7;

-- A dispatch is one logical message, not one row per device. An outstanding
-- claim reserves a slot until finish. An explicit all-devices failure releases
-- it for a NEW activity; a lost acknowledgement never resends an old one.
create table duribun.push_dispatch (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null,
  space uuid not null,
  kind smallint not null check (kind between 1 and 7),
  claimed_at timestamptz not null,
  local_day date not null,
  anniversary integer,
  device_ids uuid[] not null,
  sent boolean,
  foreign key (space,recipient) references public.couple_members(couple_id,user_id) on delete cascade,
  check ((kind=6)=(anniversary is not null))
);
create unique index push_dispatch_day on duribun.push_dispatch(recipient,local_day,kind)
  where kind<7 and sent is distinct from false;
create unique index push_dispatch_milestone on duribun.push_dispatch(recipient,space,anniversary)
  where kind=6 and sent is distinct from false;
-- Reviewing optional messages is a separate decision from consuming a quota.
-- Even when skipped at 19:00 we must not revisit them after a second tick.
create table duribun.push_evening (
  recipient uuid references public.profiles(id) on delete cascade,
  local_day date,
  primary key(recipient,local_day)
);
alter table duribun.push_dispatch enable row level security;
alter table duribun.push_evening enable row level security;
revoke all on duribun.push_dispatch,duribun.push_evening from public,anon,authenticated,service_role;

create function duribun.schedule_push_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  local_at timestamp := new.created_at at time zone 'Asia/Seoul';
  cutoff timestamptz := (local_at::date + time '22:00') at time zone 'Asia/Seoul';
  morning timestamptz := (local_at::date + time '09:00') at time zone 'Asia/Seoul';
  evening timestamptz := (local_at::date + time '19:00') at time zone 'Asia/Seoul';
begin
  if new.kind=5 then
    -- Candidate counts are determined at the evening review, never carried forward.
    if new.created_at>=morning and new.created_at<cutoff then
      new.due_at := case when new.created_at<=evening then evening else evening+interval '24 hours' end;
    end if;
    return new;
  end if;
  if not duribun.push_enabled(new.recipient,new.kind::int)
      or not exists(select from duribun.push_subscriptions s where s.recipient=new.recipient) then
    return new;
  end if;
  if new.kind=7 then
    new.due_at := new.created_at;
  elsif new.kind between 1 and 4 then
    if new.created_at>=morning and new.created_at<cutoff then
      -- Couple writes are serialized by v2. Reuse the first eligible activity's
      -- original deadline even if it has since been read or replaced. A new
      -- window must start from scratch following a disconnect/restore.
      select min(e.due_at) into new.due_at from duribun.push_events e
      where e.recipient=new.recipient and e.space=new.space and e.kind between 1 and 4
        and e.due_at>new.created_at and e.due_at<cutoff and e.created_at<=new.created_at
        and e.considered_at is null and not exists(
          select from duribun.push_events change
          where change.space=new.space and change.kind=7 and change.created_at>=e.created_at
        );
      new.due_at := coalesce(new.due_at,new.created_at+interval '5 minutes');
      if new.due_at>=cutoff then new.due_at:=null; end if;
    end if;
    if new.kind=3 and new.due_at is null then
      new.due_at := case when new.created_at<morning then morning else morning+interval '24 hours' end;
    end if;
  end if;
  return new;
end $$;
revoke all on function duribun.schedule_push_event() from public,anon,authenticated,service_role;
create trigger push_schedule before insert on duribun.push_events
  for each row execute function duribun.schedule_push_event();

create function duribun.push_milestone(who uuid, pair uuid, today date)
returns integer language sql stable set search_path='' as $$
  select duribun.push_anniversary(p.started_on,today+1)
  from duribun.pair_settings p join public.couples c on c.id=p.space
    join public.couple_members m on m.couple_id=c.id
  where p.space=pair and m.user_id=who and c.status='active' and p.started_on is not null
    and exists(select from public.couple_members partner where partner.couple_id=pair and partner.user_id<>who)
$$;
revoke all on function duribun.push_milestone(uuid,uuid,date) from public,anon,authenticated,service_role;

-- A bounded grace interval absorbs minute-clock jitter without turning old
-- failed jobs into reminders. Keep 07 independent, including request + cancel.
create function duribun.push_jobs(at_time timestamptz)
returns table(recipient uuid, space uuid, lane int, deadline timestamptz, item uuid)
language sql stable set search_path='' as $$
  with boundaries as (
    select (at_time at time zone 'Asia/Seoul')::date as today
  ), times as (
    select today, (today+time '09:00') at time zone 'Asia/Seoul' as morning,
      (today+time '19:00') at time zone 'Asia/Seoul' as evening,
      (today+time '22:00') at time zone 'Asia/Seoul' as cutoff from boundaries
  )
  select e.recipient,e.space,case e.kind when 7 then 7 when 5 then 5 else 1 end,
    e.due_at,e.id
  from duribun.push_events e cross join times t
  where e.considered_at is null and e.cancelled_at is null and e.due_at<=at_time
    and e.due_at>at_time-interval '5 minutes'
    and (e.kind=7 or (at_time>=t.morning and at_time<t.cutoff))
  union all
  select e.recipient,e.space,7,e.due_at,e.id
  from duribun.push_events e where e.kind=7 and e.considered_at is null and e.cancelled_at is null
    and e.due_at<=at_time-interval '5 minutes'
  union all
  -- A 21:59:xx deadline may first be polled just after 22:00. Its unopened
  -- reviews join the morning digest; no other stale daytime events are replayed.
  select e.recipient,e.space,1,t.morning,e.id
  from duribun.push_events e cross join times t
  where at_time>=t.morning and at_time<t.morning+interval '5 minutes' and e.kind=3
    and e.considered_at is null and e.cancelled_at is null
    and e.due_at>t.cutoff-interval '24 hours 5 minutes' and e.due_at<t.cutoff-interval '24 hours'
  union all
  select m.user_id,m.couple_id,5,t.evening,null::uuid
  from times t cross join duribun.push_settings s join public.couple_members m on m.user_id=s.recipient
  where at_time>=t.evening and at_time<t.evening+interval '5 minutes'
    and s.enabled and 6=any(s.kinds)
    and not exists(select from duribun.push_evening x where x.recipient=m.user_id and x.local_day=t.today)
    and duribun.push_milestone(m.user_id,m.couple_id,t.today) is not null
$$;
revoke all on function duribun.push_jobs(timestamptz) from public,anon,authenticated,service_role;

create function duribun.push_due() returns boolean
language sql security definer set search_path='' as $$
  select exists(select from duribun.push_jobs(clock_timestamp()))
$$;
revoke all on function duribun.push_due() from public,anon,authenticated,service_role;

-- No text, place names, subscription details or signatures are returned by
-- the user-facing lookup. Recheck live access both on arrival and on click.
create function duribun.push_payload(d duribun.push_dispatch, at_time timestamptz)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  targets uuid[]:='{}';
  n int:=1;
begin
  if d.sent is false or not exists(
    select from public.couples c join public.couple_members m on m.couple_id=c.id
    where c.id=d.space and m.user_id=d.recipient and
      (c.status='active' or (d.kind=7 and c.status='disconnect_pending' and c.delete_after>at_time))
  ) then return '{}'::jsonb; end if;
  if d.kind not in (6,7) then
    select count(*),coalesce((array_agg(e.target order by e.created_at desc,e.id)
      filter(where e.target is not null))[1:100],'{}')
    into n,targets from duribun.push_events e
    where e.dispatch_id=d.id and e.recipient=d.recipient and e.space=d.space
      and e.kind=d.kind and e.cancelled_at is null and duribun.push_valid(e,at_time);
    if n=0 then return '{}'::jsonb; end if;
  end if;
  return jsonb_build_object('id',d.id,'kind',d.kind,'userId',d.recipient,'coupleId',d.space,
    'targets',targets,'count',n,'anniversary',d.anniversary);
end $$;
revoke all on function duribun.push_payload(duribun.push_dispatch,timestamptz)
  from public,anon,authenticated,service_role;

create or replace function duribun.push_open(p_recipient uuid,p_id uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce((select duribun.push_payload(d,statement_timestamp())
    from duribun.push_dispatch d where d.id=p_id and d.recipient=p_recipient),'{}'::jsonb)
$$;
revoke all on function duribun.push_open(uuid,uuid) from public,anon,authenticated,service_role;

-- One RPC transaction atomically closes each original group and reserves at
-- most one delivery. Hold no DB locks during network I/O. Only the owner can
-- inject a clock (for deterministic disposable PostgreSQL tests).
create function duribun.take_push(at_time timestamptz,p_limit int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  job record;
  today date:=(at_time at time zone 'Asia/Seoul')::date;
  evening timestamptz:=(today+time '19:00') at time zone 'Asia/Seoul';
  milestone int;
  winner smallint;
  chosen uuid[];
  devices jsonb;
  device_ids uuid[];
  batch duribun.push_dispatch;
  payload jsonb;
  result jsonb:='[]';
begin
  -- Serialize the very short claim phase across urgent and cron invocations.
  perform pg_advisory_xact_lock(3472181,70112);
  for job in
    select j.recipient,j.space,j.lane,j.deadline,case when j.lane=7 then j.item end as urgent,
      array_agg(j.item) filter(where j.item is not null) as items
    from duribun.push_jobs(at_time) j
    group by 1,2,3,4,5
    order by (j.lane=7) desc,j.deadline,j.recipient,j.lane desc
    limit least(100,greatest(1,coalesce(p_limit,20)))
  loop
    milestone:=null;
    winner:=null;
    chosen:='{}';
    -- Mark every activity considered, including losers, without marking any read.
    update duribun.push_events set considered_at=at_time where id=any(job.items);

    if job.lane=5 then
      insert into duribun.push_evening(recipient,local_day) values(job.recipient,today)
      on conflict do nothing;
      if not found then continue; end if;
      -- A basic group spanning 19:00 wins, even if its claim runs in this tick.
      if exists(select from duribun.push_events e
        where e.recipient=job.recipient and e.space=job.space and e.kind between 1 and 4
          and e.due_at>=evening and e.due_at<evening+interval '6 minutes'
          and e.created_at<=evening and (e.cancelled_at is null or e.cancelled_at>=evening))
        or exists(select from duribun.push_dispatch d where d.recipient=job.recipient
          and d.kind between 1 and 4 and d.claimed_at>=evening and d.claimed_at<evening+interval '1 minute'
          and d.sent is distinct from false)
      then continue; end if;
      if duribun.push_enabled(job.recipient,6) then
        milestone:=duribun.push_milestone(job.recipient,job.space,today);
        if milestone is not null and not exists(select from duribun.push_dispatch d
          where d.recipient=job.recipient and d.space=job.space and d.kind=6
            and d.anniversary=milestone and d.sent is distinct from false)
        then winner:=6; else milestone:=null; end if;
      end if;
    end if;

    if winner is null then
      -- Recheck the latest state and settings before ranking. A capped kind
      -- must never hide its eligible runner-up.
      select e.kind,array_agg(e.id order by e.created_at desc,e.id)
      into winner,chosen
      from duribun.push_events e
      where e.id=any(job.items) and e.cancelled_at is null and (e.kind=7 or e.read_at is null)
        and duribun.push_enabled(e.recipient,e.kind::int)
        and duribun.push_valid(e,at_time)
        and (e.kind=7 or not exists(
          select from duribun.push_dispatch d
          where d.recipient=e.recipient and d.local_day=today and d.kind=e.kind
            and d.sent is distinct from false))
      group by e.kind
      order by case e.kind when 3 then 1 when 4 then 2 when 1 then 3 when 2 then 4 else 5 end
      limit 1;
    end if;
    if winner is null then continue; end if;

    select array_agg(s.id),jsonb_agg(jsonb_build_object('id',s.id,'subscription',
      jsonb_build_object('endpoint',s.endpoint,'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth))))
    into device_ids,devices from duribun.push_subscriptions s where s.recipient=job.recipient;
    if devices is null then continue; end if;
    insert into duribun.push_dispatch(recipient,space,kind,claimed_at,local_day,anniversary,device_ids)
    values(job.recipient,job.space,winner,at_time,today,milestone,device_ids)
    on conflict do nothing returning * into batch;
    if not found then continue; end if;
    update duribun.push_events set dispatch_id=batch.id where id=any(chosen);
    payload:=duribun.push_payload(batch,at_time);
    if payload='{}'::jsonb then
      update duribun.push_dispatch set sent=false where id=batch.id;
    else
      result:=result||jsonb_build_array(payload||jsonb_build_object('devices',devices));
    end if;
  end loop;
  return result;
end $$;
revoke all on function duribun.take_push(timestamptz,int) from public,anon,authenticated,service_role;

create function public.push_claim(p_limit int default 20)
returns jsonb language sql security definer set search_path='' as $$
  select duribun.take_push(clock_timestamp(),p_limit)
$$;
revoke all on function public.push_claim(int) from public,anon,authenticated;
grant execute on function public.push_claim(int) to service_role;

create function public.push_finish(p_id uuid,p_sent boolean,p_expired uuid[] default '{}')
returns boolean language plpgsql security definer set search_path='' as $$
declare
  batch duribun.push_dispatch;
begin
  if p_sent is null then return false; end if;
  update duribun.push_dispatch set sent=p_sent where id=p_id and sent is null returning * into batch;
  if not found then return false; end if;
  -- Never let a stale response remove a refreshed or reassigned subscription.
  delete from duribun.push_subscriptions s where s.id=any(p_expired) and s.id=any(batch.device_ids)
    and s.recipient=batch.recipient and s.updated_at<=batch.claimed_at;
  return true;
end $$;
revoke all on function public.push_finish(uuid,boolean,uuid[]) from public,anon,authenticated;
grant execute on function public.push_finish(uuid,boolean,uuid[]) to service_role;
