-- PUSH-04. Kind 05 stays in the in-app activity log, never in push preferences.
-- Keep the subscription and every other preference. A user who only selected
-- 05 should not be enrolled in another kind or left with alerts enabled.
-- Both clients validate incoming choices before changing saved settings.
-- Reject stale requests containing 05 without changing session or read logic.
do $policy$
declare
  client text := pg_get_functiondef('public.push_client(text,jsonb)'::regprocedure);
  native_client text := pg_get_functiondef('public.push_native(text,jsonb)'::regprocedure);
  enabled_fn text := pg_get_functiondef('duribun.push_enabled(uuid,integer)'::regprocedure);
  old_kinds text := '^[12356]$';
  old_enabled text := 'p_kind in (1,2,3,5,6)';
begin
  perform pg_advisory_xact_lock(3472181,70112);
  if cardinality(string_to_array(client,old_kinds))<>2
    or cardinality(string_to_array(native_client,old_kinds))<>2
    or cardinality(string_to_array(enabled_fn,old_enabled))<>2 then
    raise exception 'Unexpected PUSH-04 notification preference definition';
  end if;
  execute replace(client,old_kinds,'^[1236]$');
  execute replace(native_client,old_kinds,'^[1236]$');
  execute replace(enabled_fn,old_enabled,'p_kind in (1,2,3,6)');

  lock table duribun.push_settings in access exclusive mode;
  update duribun.push_settings
    set kinds=array_remove(kinds,5::smallint),
        enabled=enabled and cardinality(array_remove(kinds,5::smallint))>0
    where 5=any(kinds);
  alter table duribun.push_settings
    drop constraint push_settings_kinds_check,
    add constraint push_settings_kinds_check check (kinds <@ '{1,2,3,6}'::smallint[]);
end $policy$;

revoke all on function public.push_client(text,jsonb),public.push_native(text,jsonb),
  duribun.push_enabled(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.push_client(text,jsonb) to authenticated;
grant execute on function public.push_native(text,jsonb) to service_role;
