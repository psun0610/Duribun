-- The choice belongs to the place, not to a profile. Keep it on the image
-- so removing that image also removes the choice without touching other photos.
alter table duribun.photos add column is_cover boolean not null default false;
create unique index photos_one_cover on duribun.photos(place) where is_cover;

-- Only rank rows that are already visible to this reader. Never serialize
-- the selected id, which can become private again when a review is withdrawn.
create or replace view duribun.cards as
select cp.id,cp.couple_id,cp.kind,cp.visit_date as date,cp.created_at,cp.revision as version,
  cp.name,cp.address,cp.category,
  coalesce(nullif(split_part(btrim(cp.address), ' ',1),''),'미상') as region,
  exists(select from duribun.interests where place=cp.id and actor=auth.uid()) and cp.kind='candidate' as mine,
  exists(select from duribun.interests where place=cp.id and actor<>auth.uid()) and cp.kind='candidate' as partner,
  (select max(added) from duribun.interests where place=cp.id) as latest,
  own.id is not null as "myRated", other.id is not null as "partnerRated",
  (select f.path from duribun.visible_photos f where f.place=cp.id
    order by (f.id=cover.id) desc,f.added desc,f.id desc limit 1) as thumbnail,
  cp.pin_lat as latitude,cp.pin_lng as longitude,cp.memo,
  own.rating as "myRating",round((own.rating+other.rating)/2,1) as average,
  coalesce(own.one_line_review,'') as preview,
  case when own.id is not null then coalesce(other.one_line_review,'') else '' end as "partnerPreview",
  case when own.id is not null then other.rating end as "partnerRating",
  cp.provider_place_id as "providerId", journal.live_query as "liveQuery"
from duribun.entries cp
join public.couple_places journal on journal.id=cp.id
left join duribun.photos cover on cover.place=cp.id and cover.is_cover
left join public.reviews own on own.couple_place_id=cp.id and own.author_id=auth.uid() and not own.incomplete
left join public.reviews other on other.couple_place_id=cp.id and other.author_id<>auth.uid() and not other.incomplete;

-- public.v2 owns authentication, the active couple lock, idempotency and receipts.
-- A cover change does not grant access to the file or change sharing consent.
create function duribun.set_cover(a jsonb, space uuid) returns jsonb
language plpgsql set search_path='' as $$
declare
  target uuid := (a->>'id')::uuid;
  photo uuid := (a->>'photoId')::uuid;
  current_place public.couple_places;
begin
  if target is null or photo is null or jsonb_typeof(a->'version') is distinct from 'number'
    or (a->>'version') !~ '^[1-9][0-9]*$'
    or (a - array['id','photoId','version','requestId']) <> '{}'::jsonb then
    return duribun.fail('invalid');
  end if;
  select * into current_place from public.couple_places
    where id=target and couple_id=space and removed_at is null and kind in ('candidate','visited');
  if not found then return duribun.fail('not_found'); end if;
  if current_place.revision <> (a->>'version')::integer then
    return duribun.fail('conflict') || jsonb_build_object('version',current_place.revision);
  end if;
  if not exists(select from duribun.visible_photos f where f.place=target and f.id=photo) then
    return duribun.fail('not_found');
  end if;
  update duribun.photos set is_cover=false where place=target and is_cover and id<>photo;
  update duribun.photos set is_cover=true where place=target and id=photo and not is_cover;
  update public.couple_places set revision=revision+1 where id=target;
  return jsonb_build_object('ok',true,'id',target,'kind',current_place.kind);
end $$;
revoke all on function duribun.set_cover(jsonb,uuid) from public,anon,authenticated,service_role;

-- Keep the existing writer and ACK/retry protocol, including their grants.
do $migration$
declare
  writer text := pg_get_functiondef('duribun.change_place(text,jsonb,uuid,uuid)'::regprocedure);
  dispatch text := $old$  if not (a ? 'liveQuery') then$old$;
  notify text := pg_get_functiondef('duribun.broadcast_journal()'::regprocedure);
  photo_actions text := $old$when 'register','updatePlace','addPhoto','deletePhoto' then$old$;
begin
  if cardinality(string_to_array(writer,dispatch)) <> 2
    or cardinality(string_to_array(notify,photo_actions)) <> 2 then
    raise exception 'Unexpected place writer or journal delivery definition';
  end if;
  execute replace(writer,dispatch,$new$  if act='setCover' then
    return duribun.set_cover(a,space);
  end if;
$new$ || dispatch);
  execute replace(notify,photo_actions,
    $new$when 'register','updatePlace','addPhoto','deletePhoto','setCover' then$new$);
end $migration$;
