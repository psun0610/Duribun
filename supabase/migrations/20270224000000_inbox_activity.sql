-- App inbox only. Keep the closed list of dispatchable push kinds unchanged.
alter table duribun.push_events
  drop constraint push_events_kind_check,
  add constraint push_events_kind_check check(kind in (1,2,3,5,6,7,8,9,10)),
  add column prior_name text,
  add column changed_name text,
  add column milestone_day date;

-- Reuse the original membership, cancellation and destination checks.
do $patch$
declare
  fn text := pg_get_functiondef('duribun.push_valid(duribun.push_events,timestamptz)'::regprocedure);
  connection text := pg_get_functiondef('duribun.push_connection_change()'::regprocedure);
begin
  if strpos(fn,'when 7 then return true;')=0 or strpos(fn,'when 6 then return exists(')=0
    or strpos(connection,'new.disconnect_requested_by,7);')=0 or strpos(connection,'auth.uid(),7);')=0
    then raise exception 'Unexpected inbox function definition'; end if;
  execute replace(replace(fn,'when 7 then return true;', 'when 7,8,9,10 then return true;'),
    'when 6 then return exists(', 'when 6 then
      if e.milestone_day is not null then
        return coalesce(duribun.push_milestone(e.recipient,e.space,e.milestone_day)=e.revision,false);
      end if;
      return exists(');
  execute replace(replace(connection,'new.disconnect_requested_by,7);','new.disconnect_requested_by,7,null,1);'),
    'auth.uid(),7);','auth.uid(),7,null,2);');
end $patch$;

create function duribun.inbox_profile_changed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.id is distinct from auth.uid() then return null; end if;
  insert into duribun.push_events(space,recipient,actor,kind,prior_name,changed_name)
  select c.id,b.user_id,new.id,k.kind,
    case when k.kind=9 then old.display_name end,case when k.kind=9 then new.display_name end
  from public.couple_members a join public.couples c on c.id=a.couple_id
    join public.couple_members b on b.couple_id=c.id and b.user_id<>a.user_id
    cross join (values(8),(9)) k(kind)
  where a.user_id=new.id and c.status='active' and
    ((k.kind=8 and old.avatar_url is distinct from new.avatar_url)
      or (k.kind=9 and old.display_name is distinct from new.display_name));
  return null;
end $$;
create trigger inbox_profile_changed after update of display_name,avatar_url on public.profiles
  for each row when (old.avatar_url is distinct from new.avatar_url or old.display_name is distinct from new.display_name)
  execute function duribun.inbox_profile_changed();

create function duribun.inbox_date_changed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform duribun.push_record(new.space,auth.uid(),10);
  return null;
end $$;
create trigger inbox_date_changed after update of started_on on duribun.pair_settings
  for each row when (old.started_on is not null and old.started_on is distinct from new.started_on)
  execute function duribun.inbox_date_changed();

-- One check per recipient/day/slot, independent of device count. Do not enqueue a second push.
create function duribun.inbox_milestone() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  target_day date := new.local_day + case when new.anniversary_today then 0 else 1 end;
begin
  insert into duribun.push_events(space,recipient,kind,revision,milestone_day,created_at)
  select m.couple_id,m.user_id,6,duribun.push_milestone(m.user_id,m.couple_id,target_day),target_day,
    (new.local_day + case when new.anniversary_today then time '00:00' else time '19:00' end) at time zone 'Asia/Seoul'
  from public.couple_members m
  where m.user_id=new.recipient and duribun.push_milestone(m.user_id,m.couple_id,target_day) is not null;
  return null;
end $$;
create trigger inbox_milestone after insert on duribun.push_reminder_checks
  for each row execute function duribun.inbox_milestone();

revoke all on function duribun.inbox_profile_changed(),duribun.inbox_date_changed(),duribun.inbox_milestone()
  from public,anon,authenticated,service_role;

create or replace function public.notification_inbox(p_space uuid)
returns jsonb language sql security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id',e.id,'kind',e.kind,'target',e.target,'read',e.read_at is not null,
    'revision',e.revision,'priorName',e.prior_name,'changedName',e.changed_name,'milestoneDay',e.milestone_day,
    'createdAt',e.created_at,'expiresAt',e.read_at + interval '336 hours'
  )) order by e.created_at desc,e.id),'[]'::jsonb)
  from duribun.push_events e
  where e.recipient=auth.uid() and e.space=p_space and e.cancelled_at is null
    and (e.read_at is null or e.read_at > statement_timestamp()-interval '336 hours')
    and duribun.push_valid(e,statement_timestamp())
$$;
