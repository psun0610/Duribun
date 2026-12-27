-- Apply in one transaction after photo_order. No backfill or inferred date.
alter table duribun.photos add column captured_on date;

-- This private view already filters by the exact download authorization.
create or replace view duribun.ordered_photos as
select f.id,f.place,f.actor,f.category,f.path,f.added,p.is_cover,p.display_slot,p.captured_on
from duribun.visible_photos f join duribun.photos p on p.id=f.id;

-- Keep authorization, storage staging, receipts, blind reviews and ordering
-- unchanged. Validate before consuming a staging record and insert only once.
do $migration$
declare
  writer text := replace(pg_get_functiondef(
    'duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure),chr(13),'');
  details text := pg_get_functiondef('duribun.details(uuid)'::regprocedure);
  stage text := $old$    if act='stagePhoto' then$old$;
  photo_insert text := $old$insert into duribun.photos(place,actor,path,from_candidate)
      values(target,actor_id,path_value,cp.kind='candidate');$old$;
  photo_fields text := $old$'cover',f.is_cover)$old$;
begin
  if cardinality(string_to_array(writer,stage)) <> 2
    or cardinality(string_to_array(writer,photo_insert)) <> 2
    or cardinality(string_to_array(details,photo_fields)) <> 2 then
    raise exception 'Unexpected staged photo writer or detail fields';
  end if;
  writer := replace(writer,stage,$new$    if act='addPhoto' and a->>'capturedOn' is not null then
      if (a->>'capturedOn') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return invalid; end if;
      begin
        if (a->>'capturedOn')::date > (clock_timestamp() at time zone 'Asia/Seoul')::date then
          return invalid;
        end if;
      exception when datetime_field_overflow or invalid_datetime_format then return invalid;
      end;
    end if;
$new$ || stage);
  execute replace(writer,photo_insert,$new$insert into duribun.photos(place,actor,path,from_candidate,captured_on)
      values(target,actor_id,path_value,cp.kind='candidate',(a->>'capturedOn')::date);$new$);
  execute replace(details,photo_fields,$new$'cover',f.is_cover,'capturedOn',f.captured_on)$new$);
end $migration$;

-- Rollback after commit: restore previous change_place_core and details
-- definitions in one transaction. Keep the nullable column and private view
-- so no stored date is lost. Older clients need no schema rollback.
