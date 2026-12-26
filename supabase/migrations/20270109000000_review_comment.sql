-- The text column already holds longer comments. Change only input normalization
-- and validation in the original writer, preserving the wrappers and grants.
do $migration$
declare
  writer text := replace(pg_get_functiondef(
    'duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure), chr(13), '');
  old_body text := $old$body text := regexp_replace(a->>'comment',$old$;
  old_limit text := $old$length(body) not between 1 and 40 or body ~ '[[:cntrl:]]'$old$;
begin
  if cardinality(string_to_array(writer, old_body)) <> 2
    or cardinality(string_to_array(writer, old_limit)) <> 2 then
    raise exception 'Unexpected review comment validation in duribun.change_place_core';
  end if;
  -- Match textarea line endings before trimming and counting Unicode code points.
  writer := replace(writer, old_body,
    $new$body text := regexp_replace(replace(replace(a->>'comment', E'\r\n', E'\n'), E'\r', E'\n'),$new$);
  execute replace(writer, old_limit,
    $new$length(body) not between 1 and 300 or replace(body, E'\n', '') ~ '[[:cntrl:]]'$new$);
end $migration$;
