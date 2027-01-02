-- History is private to the current recipient. Never return notification bodies.
create index push_inbox_read_time on duribun.push_events(read_at) where read_at is not null;

create function public.notification_inbox(p_space uuid)
returns jsonb language sql security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',e.id,'kind',e.kind,'target',e.target,'read',e.read_at is not null,
    'createdAt',e.created_at,'expiresAt',e.read_at + interval '336 hours'
  ) order by e.created_at desc,e.id),'[]'::jsonb)
  from duribun.push_events e
  where e.recipient=auth.uid() and e.space=p_space
    and e.cancelled_at is null and e.kind in (1,2,3,5,6,7)
    and (e.read_at is null or e.read_at > statement_timestamp()-interval '336 hours')
    and duribun.push_valid(e,statement_timestamp())
$$;
revoke all on function public.notification_inbox(uuid) from public,anon,authenticated,service_role;
grant execute on function public.notification_inbox(uuid) to authenticated;

-- Leave unread events, dispatch receipts and milestone deduplication intact.
create function duribun.prune_read_notifications()
returns void language sql set search_path='' as $$
  delete from duribun.push_events
  where read_at is not null and read_at <= statement_timestamp()-interval '336 hours'
$$;
revoke all on function duribun.prune_read_notifications() from public,anon,authenticated,service_role;

do $schedule$
begin
  if not exists(select from pg_available_extensions where name='pg_cron')
      and current_setting('test.uid',true) is not null then return; end if;
  create extension if not exists pg_cron;
  perform cron.schedule('duribun-read-notifications-14d','15 18 * * *',
      'select duribun.prune_read_notifications()');
end $schedule$;
