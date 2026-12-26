-- 20261228 renamed the 20261227 writer. Keep its grants, the v2 lock,
-- rubric and consent wrappers, and the existing owner-only file cleanup.
do $migration$
declare
  writer text := replace(pg_get_functiondef(
    'duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure), chr(13), '');
  review_guard text := replace($old$    if (select count(*) from duribun.photos where place=target and actor=actor_id) not between 1 and 10 then
      return duribun.fail('photo_required');
    end if;$old$, chr(13), '');
  delete_guard text := replace($old$    if exists(select from public.reviews where couple_place_id=target and author_id=actor_id
        and previous_metrics is not null)
      and exists(select from duribun.photos where place=target and actor=actor_id and id=(a->>'photoId')::uuid)
      and (select count(*) from duribun.photos where place=target and actor=actor_id)=1 then
      return duribun.fail('photo_required');
    end if;
$old$, chr(13), '');
begin
  -- Fail before changing anything if either original check has drifted.
  if cardinality(string_to_array(writer, review_guard)) <> 2
    or cardinality(string_to_array(writer, delete_guard)) <> 2 then
    raise exception 'Unexpected review photo checks in duribun.change_place_core';
  end if;
  writer := replace(writer, review_guard, $new$    if (select count(*) from duribun.photos where place=target and actor=actor_id)>10 then
      return duribun.fail('photo_limit');
    end if;$new$);
  execute replace(writer, delete_guard, '');
end $migration$;
