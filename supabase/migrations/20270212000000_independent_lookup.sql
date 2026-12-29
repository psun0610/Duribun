-- Keep the authored title and province independent of the lookup text.
-- The server checks the signed query, branch ID and address province.
-- Preserve existing records, permissions, manual addresses and retry rules.
do $migration$
declare
  writer text := pg_get_functiondef('duribun.register_authored(jsonb,uuid,uuid)'::regprocedure);
  prior text := $old$query_text is distinct from (area||' '||title) or length(query_text)>80$old$;
  replacement text := $new$query_text is null or length(query_text) not between 1 and 80
      or query_text ~ '^[[:space:]]|[[:space:]]$'$new$;
begin
  if position(prior in writer)=0 then
    raise exception 'Unexpected authored registration lookup validation';
  end if;
  execute replace(writer,prior,replacement);
end $migration$;
