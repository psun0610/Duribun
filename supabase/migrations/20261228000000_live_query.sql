-- Apply atomically after private_memories. Never backfill from provider data.
alter table public.couple_places
  add column live_query text,
  add constraint live_query_without_pin check (
    live_query is null or (length(live_query) between 1 and 150
      and pin_lat is null and pin_lng is null)
  );

-- Preserve the card column order, review visibility and photo projection.
-- Only browse/details serialize cards. Match and receipts do not read the query.
create or replace view duribun.cards as
select cp.id,cp.couple_id,cp.kind,cp.visit_date as date,cp.created_at,cp.revision as version,
  cp.name,cp.address,cp.category,
  coalesce(nullif(split_part(btrim(cp.address), ' ',1),''),'미상') as region,
  exists(select from duribun.interests where place=cp.id and actor=auth.uid()) and cp.kind='candidate' as mine,
  exists(select from duribun.interests where place=cp.id and actor<>auth.uid()) and cp.kind='candidate' as partner,
  (select max(added) from duribun.interests where place=cp.id) as latest,
  own.id is not null as "myRated", other.id is not null as "partnerRated",
  (select path from duribun.visible_photos where place=cp.id order by added desc,id desc limit 1) as thumbnail,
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

-- public.v2 already holds the couple lock and owns authorization, receipts and
-- exception handling. Reuse the existing writer for every transition.
alter function duribun.change_place(text,jsonb,uuid,uuid) rename to change_place_core;

create function duribun.change_place(act text,a jsonb,space uuid,token uuid)
returns jsonb language plpgsql as $$
declare
  query_text text;
  provider_id text;
  existing_id uuid;
  result jsonb;
begin
  if not (a ? 'liveQuery') then
    return duribun.change_place_core(act,a,space,token);
  end if;
  if act <> 'register' or jsonb_typeof(a->'liveQuery') is distinct from 'string'
    or (a ? 'pin' and a->'pin' <> 'null'::jsonb) then
    return duribun.fail('invalid');
  end if;
  query_text := btrim(a->>'liveQuery');
  if query_text !~ '[^[:space:]]' or length(query_text)>150 then
    return duribun.fail('invalid');
  end if;
  provider_id := a->>'providerId';
  if provider_id is not null then
    if jsonb_typeof(a->'providerId') <> 'string' or provider_id !~ '^[0-9]{1,128}$'
      or length(query_text)>80
      or a->>'userName' is distinct from '카카오맵 장소'
      or a->>'userAddress' is distinct from '미상' then
      return duribun.fail('invalid');
    end if;
    select id into existing_id from duribun.entries
      where couple_id=space and provider_place_id=provider_id;
  elsif jsonb_typeof(a->'name') is distinct from 'string'
    or jsonb_typeof(a->'address') is distinct from 'string'
    or btrim(a->>'address') is distinct from query_text then
    return duribun.fail('invalid');
  end if;

  -- Never persist a search response URL. A second registration can add
  -- interest, but may not replace the first writer's query or a legacy row.
  result := duribun.change_place_core(act,a-'liveQuery'-'providerUrl',space,token);
  if result->>'ok'='true' and existing_id is null then
    update public.couple_places set live_query=query_text
      where id=(result->>'id')::uuid and couple_id=space and live_query is null;
  end if;
  return result;
end $$;

revoke all on function duribun.change_place_core(text,jsonb,uuid,uuid),
  duribun.change_place(text,jsonb,uuid,uuid) from public,anon,authenticated;
