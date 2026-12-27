-- Deploy in one transaction after place_cover. Existing photos have no slot:
-- until the first sort, the most recent visible photo follows any explicit cover.
alter table duribun.photos add column display_slot bigint check (display_slot > 0);

-- Keep ranks strictly internal. The visible view applies the same gate as file
-- downloads. No hidden cover, rank gap, count or consent is part of a card.
create view duribun.ordered_photos as
select f.id,f.place,f.actor,f.category,f.path,f.added,p.is_cover,p.display_slot
from duribun.visible_photos f join duribun.photos p on p.id=f.id;
revoke all on duribun.ordered_photos from public,anon,authenticated,service_role;

create or replace view duribun.cards as
select cp.id,cp.couple_id,cp.kind,cp.visit_date as date,cp.created_at,cp.revision as version,
  cp.name,cp.address,cp.category,
  coalesce(nullif(split_part(btrim(cp.address), ' ',1),''),'미상') as region,
  exists(select from duribun.interests where place=cp.id and actor=auth.uid()) and cp.kind='candidate' as mine,
  exists(select from duribun.interests where place=cp.id and actor<>auth.uid()) and cp.kind='candidate' as partner,
  (select max(added) from duribun.interests where place=cp.id) as latest,
  own.id is not null as "myRated", other.id is not null as "partnerRated",
  (select f.path from duribun.ordered_photos f where f.place=cp.id
    order by f.is_cover desc,f.display_slot nulls last,f.added desc,f.id desc limit 1) as thumbnail,
  cp.pin_lat as latitude,cp.pin_lng as longitude,cp.memo,
  own.rating as "myRating",round((own.rating+other.rating)/2,1) as average,
  coalesce(own.one_line_review,'') as preview,
  case when own.id is not null then coalesce(other.one_line_review,'') else '' end as "partnerPreview",
  case when own.id is not null then other.rating end as "partnerRating",
  cp.provider_place_id as "providerId", journal.live_query as "liveQuery"
from duribun.entries cp
join public.couple_places journal on journal.id=cp.id
left join public.reviews own on own.couple_place_id=cp.id and own.author_id=auth.uid() and not own.incomplete
left join public.reviews other on other.couple_place_id=cp.id and other.author_id<>auth.uid() and not other.incomplete;

-- public.v2 holds the couple lock, authenticates, checks active state, and
-- owns receipts. No max-count assumption: old imported albums may be larger.
create function duribun.order_photos(a jsonb, space uuid) returns jsonb
language plpgsql set search_path='' as $$
declare
  target uuid := (a->>'id')::uuid;
  current_place public.couple_places;
  requested uuid[];
  available uuid[];
begin
  if target is null or jsonb_typeof(a->'version') is distinct from 'number'
    or (a->>'version') !~ '^[1-9][0-9]*$'
    or jsonb_typeof(a->'photoIds') is distinct from 'array'
    or (a - array['id','photoIds','version','requestId']) <> '{}'::jsonb then
    return duribun.fail('invalid');
  end if;
  if jsonb_array_length(a->'photoIds')=0 or exists(
    select from jsonb_array_elements_text(a->'photoIds') t(value)
    where value is null or value !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
  ) then return duribun.fail('invalid'); end if;
  select * into current_place from public.couple_places
    where id=target and couple_id=space and removed_at is null and kind in ('candidate','visited');
  if not found then return duribun.fail('not_found'); end if;
  if current_place.revision <> (a->>'version')::integer then
    return duribun.fail('conflict') || jsonb_build_object('version',current_place.revision);
  end if;
  requested := array(select value::uuid from jsonb_array_elements_text(a->'photoIds') with ordinality t(value,n) order by n);
  available := array(select id from duribun.visible_photos where place=target order by id);
  if available <> array(select x from unnest(requested) x order by x) then
    return duribun.fail('invalid');
  end if;

  -- Redistribute only the visible positions. Newly ranked photos get slots
  -- past the existing sequence. Never renumber another user's hidden rows.
  with visible as (
    select f.id,f.display_slot,f.is_cover from duribun.ordered_photos f where f.place=target
  ), slots as (
    select display_slot,row_number() over(order by display_slot nulls last,id) as n from visible
  ), desired as (
    select f.id,row_number() over(order by f.is_cover desc,t.n) as n
    from unnest(requested) with ordinality t(id,n) join visible f on f.id=t.id
  ), tail as (
    select coalesce(max(display_slot),0) as last_slot from duribun.photos where place=target
  )
  update duribun.photos p set display_slot=coalesce(s.display_slot,tail.last_slot+s.n)
    from desired d join slots s on s.n=d.n cross join tail
    where p.id=d.id and p.place=target;
  update public.couple_places set revision=revision+1 where id=target;
  return jsonb_build_object('ok',true,'id',target,'kind',current_place.kind);
end $$;
revoke all on function duribun.order_photos(jsonb,uuid) from public,anon,authenticated,service_role;

-- Preserve previous review, consent, authorization and delivery changes.
-- Abort on schema drift rather than installing a partial contract.
do $migration$
declare
  writer text := pg_get_functiondef('duribun.change_place(text,jsonb,uuid,uuid)'::regprocedure);
  dispatch text := $old$  if act='setCover' then$old$;
  notify text := pg_get_functiondef('duribun.broadcast_journal()'::regprocedure);
  photo_actions text := $old$when 'register','updatePlace','addPhoto','deletePhoto','setCover' then$old$;
  details text := pg_get_functiondef('duribun.details(uuid)'::regprocedure);
  source text := 'from duribun.visible_photos f';
  fields text := $old$'category',f.category)$old$;
  ordering text := 'where f.place=target order by f.added,f.id';
begin
  if cardinality(string_to_array(writer,dispatch)) <> 2
    or cardinality(string_to_array(notify,photo_actions)) <> 2
    or cardinality(string_to_array(details,source)) <> 2
    or cardinality(string_to_array(details,fields)) <> 2
    or cardinality(string_to_array(details,ordering)) <> 2 then
    raise exception 'Unexpected journal writer, delivery or photo definition';
  end if;
  execute replace(writer,dispatch,$new$  if act='orderPhotos' then
    return duribun.order_photos(a,space);
  end if;
$new$ || dispatch);
  execute replace(notify,photo_actions,
    $new$when 'register','updatePlace','addPhoto','deletePhoto','setCover','orderPhotos' then$new$);
  details := replace(details,source,'from duribun.ordered_photos f');
  details := replace(details,fields,$new$'category',f.category,'cover',f.is_cover)$new$);
  execute replace(details,ordering,
    'where f.place=target order by f.is_cover desc,f.display_slot nulls last,f.added desc,f.id desc');
end $migration$;

-- Rollback after commit: roll back the client first. The additive schema can
-- remain in place. For an exact DB rollback, restore the pre-deploy definitions
-- of cards, details, change_place and broadcast_journal together, then drop
-- order_photos and ordered_photos. Keep display_slot to preserve saved order.
