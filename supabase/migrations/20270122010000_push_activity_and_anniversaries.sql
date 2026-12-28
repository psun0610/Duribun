-- PUSH-04. Keep event identity, session checks and historical dispatches.
-- Deploy in one transaction, serialized with the minute worker.
do $$ begin perform pg_advisory_xact_lock(3472181,70112); end $$;

drop index duribun.push_dispatch_day;
create index push_dispatch_recipient on duribun.push_dispatch(recipient,space);
-- All existing anniversary notifications were sent on the previous evening.
alter table duribun.push_dispatch
  add column anniversary_today boolean not null default false check (not anniversary_today or kind=6);
drop index duribun.push_dispatch_milestone;
create unique index push_dispatch_milestone
  on duribun.push_dispatch(recipient,space,anniversary,anniversary_today)
  where kind=6 and sent is distinct from false;

-- Preserve existing evening decisions. A suppressed evening reminder must
-- neither repeat on the next minute tick nor consume the midnight reminder.
alter table duribun.push_evening rename to push_reminder_checks;
alter table duribun.push_reminder_checks
  add column anniversary_today boolean not null default false,
  drop constraint push_evening_pkey,
  add primary key(recipient,local_day,anniversary_today);

-- 05 is still a valid unread item in Date Pick. Never schedule it.
update duribun.push_events set due_at=null
  where kind=5 and considered_at is null and due_at is not null;

create or replace function duribun.schedule_push_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  local_at timestamp := new.created_at at time zone 'Asia/Seoul';
  cutoff timestamptz := (local_at::date + time '22:00') at time zone 'Asia/Seoul';
  morning timestamptz := (local_at::date + time '09:00') at time zone 'Asia/Seoul';
begin
  if new.kind=5 or not duribun.push_enabled(new.recipient,new.kind::int)
    or not exists(select from duribun.push_subscriptions s where s.recipient=new.recipient)
  then return new; end if;
  if new.kind=7 then
    new.due_at:=new.created_at;
  elsif new.kind between 1 and 3 then
    if new.created_at>=morning and new.created_at<cutoff then
      -- Each kind has its own non-extending five-minute window.
      select min(e.due_at) into new.due_at from duribun.push_events e
      where e.recipient=new.recipient and e.space=new.space and e.kind=new.kind
        and e.kind between 1 and 3 and e.due_at>new.created_at and e.due_at<cutoff
        and e.created_at<=new.created_at and e.considered_at is null and not exists(
          select from duribun.push_events change
          where change.space=new.space and change.kind=7 and change.created_at>=e.created_at
        );
      new.due_at:=coalesce(new.due_at,new.created_at+interval '5 minutes');
      if new.due_at>=cutoff then new.due_at:=null; end if;
    end if;
    if new.kind=3 and new.due_at is null then
      new.due_at:=case when new.created_at<morning then morning else morning+interval '24 hours' end;
    end if;
  end if;
  return new;
end $$;

-- The third argument is now the date of the milestone itself, in Korea.
create or replace function duribun.push_milestone(who uuid,pair uuid,today date)
returns integer language sql stable set search_path='' as $$
  select duribun.push_anniversary(p.started_on,today)
  from duribun.pair_settings p join public.couples c on c.id=p.space
    join public.couple_members m on m.couple_id=c.id
  where p.space=pair and m.user_id=who and c.status='active' and p.started_on is not null
    and exists(select from public.couple_members partner where partner.couple_id=pair and partner.user_id<>who)
$$;

create or replace function duribun.push_jobs(at_time timestamptz)
returns table(recipient uuid,space uuid,lane int,deadline timestamptz,item uuid)
language sql stable set search_path='' as $$
  with boundaries as (
    select (at_time at time zone 'Asia/Seoul')::date as today
  ), times as (
    select today,(today+time '09:00') at time zone 'Asia/Seoul' as morning,
      (today+time '22:00') at time zone 'Asia/Seoul' as cutoff from boundaries
  ), reminders as (
    select t.today,slot.is_today,(t.today+slot.at_hour) at time zone 'Asia/Seoul' as due
    from times t cross join (values (true,time '00:00'),(false,time '19:00')) slot(is_today,at_hour)
  )
  select e.recipient,e.space,e.kind::int,e.due_at,e.id
  from duribun.push_events e cross join times t
  where e.considered_at is null and e.cancelled_at is null and e.due_at<=at_time
    and (e.kind=7 or (e.kind between 1 and 3 and at_time>=t.morning and at_time<t.cutoff
      and e.due_at>at_time-interval '5 minutes'))
  union all
  -- Late polling of a 21:59 review must not wake the recipient.
  select e.recipient,e.space,3,t.morning,e.id
  from duribun.push_events e cross join times t
  where at_time>=t.morning and at_time<t.morning+interval '5 minutes' and e.kind=3
    and e.considered_at is null and e.cancelled_at is null
    and e.due_at>t.cutoff-interval '24 hours 5 minutes' and e.due_at<t.cutoff-interval '24 hours'
  union all
  select m.user_id,m.couple_id,6,r.due,null::uuid
  from reminders r cross join duribun.push_settings s join public.couple_members m on m.user_id=s.recipient
  where at_time>=r.due and at_time<r.due+interval '5 minutes'
    and s.enabled and 6=any(s.kinds)
    and not exists(select from duribun.push_reminder_checks x
      where x.recipient=m.user_id and x.local_day=r.today and x.anniversary_today=r.is_today)
    and duribun.push_milestone(m.user_id,m.couple_id,case when r.is_today then r.today else r.today+1 end) is not null
$$;

create or replace function duribun.take_push(at_time timestamptz,p_limit int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  job record;
  today date:=(at_time at time zone 'Asia/Seoul')::date;
  is_today boolean;
  milestone int;
  chosen uuid[];
  devices jsonb;
  device_ids uuid[];
  batch duribun.push_dispatch;
  payload jsonb;
  result jsonb:='[]';
begin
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
    is_today:=false;
    chosen:='{}';
    if job.lane=6 then
      is_today:=(job.deadline at time zone 'Asia/Seoul')::time=time '00:00';
      insert into duribun.push_reminder_checks(recipient,local_day,anniversary_today)
        values(job.recipient,today,is_today) on conflict do nothing;
      if not found or not duribun.push_enabled(job.recipient,6) then continue; end if;
      milestone:=duribun.push_milestone(job.recipient,job.space,case when is_today then today else today+1 end);
      if milestone is null then continue; end if;
    else
      update duribun.push_events set considered_at=at_time where id=any(job.items);
      if not duribun.push_enabled(job.recipient,job.lane) then continue; end if;
      select array_agg(e.id order by e.created_at desc,e.id) into chosen
      from duribun.push_events e where e.id=any(job.items) and e.cancelled_at is null
        and (e.kind=7 or e.read_at is null) and duribun.push_valid(e,at_time);
      if chosen is null then continue; end if;
    end if;

    select array_agg(s.id),jsonb_agg(jsonb_build_object('id',s.id,'subscription',
      jsonb_build_object('endpoint',s.endpoint,'keys',jsonb_build_object('p256dh',s.p256dh,'auth',s.auth))))
    into device_ids,devices from duribun.push_subscriptions s where s.recipient=job.recipient;
    if devices is null then continue; end if;
    insert into duribun.push_dispatch(recipient,space,kind,claimed_at,local_day,anniversary,anniversary_today,device_ids)
    values(job.recipient,job.space,job.lane,at_time,today,milestone,is_today,device_ids)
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

-- Resolve the actual scheduled slot on the server, never from a device clock.
-- The mobile RPC still enforces membership, session, settings and expiry.
do $display$
declare
  payload text:=pg_get_functiondef('duribun.push_payload(duribun.push_dispatch,timestamptz)'::regprocedure);
  native_fn text:=pg_get_functiondef('public.push_native(text,jsonb)'::regprocedure);
  web_field text:='''anniversary'',d.anniversary';
  native_field text:='''anniversary'',batch.anniversary';
  quiet text:='batch.kind<>7 and extract(hour from now_at at time zone ''Asia/Seoul'') not between 9 and 21';
begin
  if cardinality(string_to_array(payload,web_field))<>2
    or cardinality(string_to_array(native_fn,native_field))<>2
    or cardinality(string_to_array(native_fn,quiet))<>2 then
      raise exception 'Unexpected PUSH-04 display contract';
  end if;
  execute replace(payload,web_field,web_field||',''anniversaryToday'',d.anniversary_today');
  execute replace(replace(native_fn,native_field,native_field||',''anniversaryToday'',batch.anniversary_today'),
    quiet,quiet||' and not (batch.kind=6 and batch.anniversary_today and extract(hour from now_at at time zone ''Asia/Seoul'')=0)');
end $display$;

revoke all on function duribun.schedule_push_event(),duribun.push_milestone(uuid,uuid,date),
  duribun.push_jobs(timestamptz),duribun.take_push(timestamptz,integer),
  duribun.push_payload(duribun.push_dispatch,timestamptz) from public,anon,authenticated,service_role;
