-- Opt in only for the journal snapshot. Keep the old page size, visibility,
-- ordering, grants and authorization path for every existing caller.
do $migration$
declare
  original text := pg_get_functiondef('duribun.browse(uuid,jsonb)'::regprocedure);
  size_sql text := $size$(case when args->'snapshot'='true'::jsonb then 250 else 20 end)$size$;
begin
  if position('limit 20 offset' in original)=0 or position('from filtered)>20+' in original)=0
     or position('snapshot' in original)>0 then
    raise exception 'Unexpected journal browse definition';
  end if;
  execute replace(replace(original, 'limit 20 offset', 'limit ' || size_sql || ' offset'),
      'from filtered)>20+', 'from filtered)>' || size_sql || '+');
end
$migration$;
-- Rollback by restoring the original duribun.browse definition in
-- 20270106000000_list_recorded_at.sql. The streaming reader accepts both sizes.
