-- PUSH-01 v1.2. Retire notification 04 only. Pet proposals, responses,
-- growth, journal broadcasts, pair settings and their receipts stay intact.
-- Serialize with the schedule worker, including any in-flight evening review.
do $$ begin perform pg_advisory_xact_lock(3472181,70112); end $$;
drop trigger push_pair_change on duribun.receipts;
drop function duribun.push_pair_change();

-- Old clicks and unacknowledged deliveries must also stop resolving. No
-- other kind is renumbered, and users retain all their remaining choices.
delete from duribun.push_events where kind=4;
delete from duribun.push_dispatch where kind=4;
update duribun.push_settings set kinds=array_remove(kinds,4::smallint) where 4=any(kinds);
alter table duribun.push_settings
  alter column kinds set default '{1,2,3}'::smallint[],
  drop constraint push_settings_kinds_check,
  add constraint push_settings_kinds_check check (kinds <@ '{1,2,3,5,6}'::smallint[]);
alter table duribun.push_events
  drop constraint push_events_kind_check,
  add constraint push_events_kind_check check (kind in (1,2,3,5,6,7));
alter table duribun.push_dispatch
  drop constraint push_dispatch_kind_check,
  add constraint push_dispatch_kind_check check (kind in (1,2,3,5,6,7));
drop index duribun.push_events_window;
create index push_events_window on duribun.push_events(recipient,space,due_at)
  where kind between 1 and 3 and due_at is not null;

-- Replace only exact v1.1 fragments. Fail the migration on contract drift
-- rather than overwriting other changes to read tracking or worker grants.
do $policy$
declare
  client text := pg_get_functiondef('public.push_client(text,jsonb)'::regprocedure);
  valid text := replace(pg_get_functiondef(
    'duribun.push_valid(duribun.push_events,timestamptz)'::regprocedure),chr(13),'');
  proposal text := replace($old$    when 4 then return exists(
      select from duribun.pair_settings p where p.space=e.space and not p.accepted
        and p.proposed_by=e.actor and p.revision=e.revision);
$old$,chr(13),'');
  schedule text := pg_get_functiondef('duribun.schedule_push_event()'::regprocedure);
  worker text := pg_get_functiondef('duribun.take_push(timestamptz,integer)'::regprocedure);
  old_rank text := 'when 3 then 1 when 4 then 2 when 1 then 3 when 2 then 4 else 5';
begin
  if cardinality(string_to_array(client,'^[1-6]$'))<>2
    or cardinality(string_to_array(client,'{1,2,3,4}'))<>2
    or cardinality(string_to_array(valid,proposal))<>2
    or cardinality(string_to_array(schedule,'kind between 1 and 4'))<>3
    or cardinality(string_to_array(worker,'kind between 1 and 4'))<>3
    or cardinality(string_to_array(worker,old_rank))<>2 then
    raise exception 'Unexpected PUSH-01 v1.1 function definition';
  end if;
  execute replace(replace(client,'^[1-6]$','^[12356]$'),'{1,2,3,4}','{1,2,3}');
  execute replace(valid,proposal,'');
  execute replace(schedule,'kind between 1 and 4','kind between 1 and 3');
  execute replace(replace(worker,'kind between 1 and 4','kind between 1 and 3'),
    old_rank,'when 3 then 1 when 1 then 2 when 2 then 3 else 4');
end $policy$;

-- Settings and dispatch both have closed allowlists. A stale or forged
-- number cannot become enabled, returned to the app or assigned a quota.
create or replace function duribun.push_enabled(p_recipient uuid,p_kind integer)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select from duribun.push_settings s where s.recipient=p_recipient and s.enabled
      and (p_kind=7 or (p_kind in (1,2,3,5,6) and p_kind=any(s.kinds)))
      and (p_kind<>6 or s.viewing_until is null or s.viewing_until<=statement_timestamp())
  )
$$;
revoke all on function duribun.push_enabled(uuid,integer),
  duribun.push_valid(duribun.push_events,timestamptz),duribun.schedule_push_event(),
  duribun.take_push(timestamptz,integer),duribun.push_open(uuid,uuid)
  from public,anon,authenticated,service_role;
revoke all on function public.push_client(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.push_client(text,jsonb) to authenticated;
