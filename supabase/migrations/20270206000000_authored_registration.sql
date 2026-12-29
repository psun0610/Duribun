-- Apply in one transaction before the new form. No backfill: an old query
-- is neither an authored title nor evidence that a region was selected.
alter table public.couple_places
  add column user_place_name text,
  add column user_region_code text,
  add column visit_time time(0),
  add column category_deferred boolean,
  add constraint authored_place_valid check (
    (user_place_name is null and user_region_code is null and visit_time is null and category_deferred is null)
    or (user_place_name is not null and user_region_code is not null
      and length(user_place_name) between 1 and 80 and user_place_name !~ '^[[:space:]]|[[:space:]]$'
      and user_region_code in ('서울','부산','대구','인천','광주','대전','울산','세종','경기',
        '강원','충북','충남','전북','전남','경북','경남','제주')
      and (visit_time is null or (kind='visited' and visit_time < time '24:00' and extract(second from visit_time)=0))));

-- A manually written place can also wait for the first review. Only allow
-- an unclassified manual source with no provider metadata or coordinates.
alter table public.places
  add constraint category_or_deferred_source check (
    category is not null or (provider_category_name is null and place_url is null
      and road_address is null and latitude is null and longitude is null and (
        (provider='kakao' and provider_place_id is not null and provider_place_id ~ '^[0-9]{1,128}$'
          and name=provider_place_id and address is null)
        or (provider='manual' and provider_place_id is null and length(btrim(name)) between 1 and 80
          and address is not null and length(btrim(address)) between 1 and 150)))),
  drop constraint category_or_kakao_reference;
alter table public.couple_places
  add constraint pending_category_has_source check (
    not pending_category or (journal_category is null and (live_query is not null
      or (user_region_code is not null and journal_address is not distinct from user_region_code)))),
  drop constraint pending_category_is_live;

create or replace view duribun.entries as
select cp.id,cp.couple_id,cp.kind,cp.visit_date,cp.created_at,cp.revision,
  cp.pin_lat,cp.pin_lng,cp.memo,p.provider_place_id,
  coalesce(cp.user_place_name,cp.journal_name,p.name) as name,
  coalesce(cp.journal_address,nullif(p.road_address,''),p.address,'') as address,
  case when not cp.pending_category then coalesce(cp.journal_category,p.category) end as category
from public.couple_places cp join public.places p on p.id=cp.place_id
where cp.removed_at is null;

-- Keep the existing private card projection, including photo ordering and
-- review visibility. Snapshot, delta, detail and region filters share it.
create or replace view duribun.cards as
select cp.id,cp.couple_id,cp.kind,cp.visit_date as date,cp.created_at,cp.revision as version,
  cp.name,cp.address,cp.category,
  coalesce(journal.user_region_code,nullif(split_part(btrim(cp.address), ' ',1),''),'미상') as region,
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
  cp.provider_place_id as "providerId", journal.live_query as "liveQuery",
  journal.user_place_name as "userPlaceName", journal.user_region_code as "userRegionCode",
  to_char(journal.visit_time,'HH24:MI') as "visitTime",
  case when journal.pending_category then journal.category_deferred end as "categoryDeferred"
from duribun.entries cp
join public.couple_places journal on journal.id=cp.id
left join public.reviews own on own.couple_place_id=cp.id and own.author_id=auth.uid() and not own.incomplete
left join public.reviews other on other.couple_place_id=cp.id and other.author_id<>auth.uid() and not other.incomplete;

-- public.v2 owns authentication, the couple lock, receipts and activity.
-- The server checks the signed result. No result fields enter this contract.
create function duribun.register_authored(a jsonb,space uuid,token uuid)
returns jsonb language plpgsql set search_path='' as $$
declare
  title text := a->>'userPlaceName';
  area text := a->>'userRegionCode';
  provider_id text := a->>'providerId';
  addr text := a->>'address';
  prefix text;
  query_text text := a->>'liveQuery';
  note text := coalesce(btrim(a->>'memo'),'');
  rubric public.place_category;
  source_id uuid;
  cp public.couple_places;
  day_value date;
  today date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
  invalid jsonb := duribun.fail('invalid');
begin
  if a - array['requestId','kind','userPlaceName','userRegionCode','providerId','address','liveQuery',
      'category','autoCategory','date','visitTime','memo'] <> '{}'::jsonb
    or jsonb_typeof(a->'userPlaceName') is distinct from 'string'
    or jsonb_typeof(a->'userRegionCode') is distinct from 'string'
    or area not in ('서울','부산','대구','인천','광주','대전','울산','세종','경기',
      '강원','충북','충남','전북','전남','경북','경남','제주')
    or length(title) not between 1 and 80 or title ~ '^[[:space:]]|[[:space:]]$'
    or not coalesce(a->>'kind' in ('visited','candidate'),false)
    or (a?'memo' and (jsonb_typeof(a->'memo')<>'string' or length(note)>200))
    or (a?'liveQuery' and jsonb_typeof(a->'liveQuery')<>'string') then return invalid; end if;

  if a?'autoCategory' then
    if a->'autoCategory'<>'true'::jsonb or a?'category' or provider_id is null then return invalid; end if;
  elsif a->>'category' in ('restaurant','cafe','activity') then
    rubric := (a->>'category')::public.place_category;
  elsif a->>'category' is distinct from 'pending' then return invalid;
  end if;

  if a->>'kind'='visited' then
    if not (a?'date') then day_value := today;
    elsif a->'date'<>'null'::jsonb then
      if a->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return invalid; end if;
      day_value := (a->>'date')::date;
      if day_value>today then return invalid; end if;
    end if;
    if a?'visitTime' and (jsonb_typeof(a->'visitTime')<>'string'
      or a->>'visitTime' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then return invalid; end if;
  elsif a?'visitTime' or a?'date' then return invalid;
  end if;

  if a?'providerId' then
    if jsonb_typeof(a->'providerId')<>'string' or provider_id !~ '^[0-9]{1,128}$'
      or a?'address' or query_text is distinct from (area||' '||title) or length(query_text)>80 then return invalid; end if;
    insert into public.places(provider,provider_place_id,name,created_by)
      values('kakao',provider_id,provider_id,auth.uid())
      on conflict(provider,provider_place_id) where provider_place_id is not null do nothing;
    select id into strict source_id from public.places where provider='kakao' and provider_place_id=provider_id;
    delete from public.couple_places where couple_id=space and place_id=source_id and removed_at is not null;
    select * into cp from public.couple_places where couple_id=space and place_id=source_id;
    if found then
      if cp.kind='visited' then
        return duribun.fail('visited') || jsonb_build_object('id',cp.id,'kind',cp.kind,'date',cp.visit_date,'existing',true);
      elsif a->>'kind'='visited' then
        return duribun.fail('existing_candidate') || jsonb_build_object('id',cp.id,'kind',cp.kind);
      end if;
      return duribun.change_place_core('interest',jsonb_build_object('id',cp.id,'value',true),space,token);
    end if;
  else
    if jsonb_typeof(a->'address') is distinct from 'string' or length(addr) not between 1 and 150 then
      return invalid;
    end if;
    if query_text is null then
      if addr<>area then return invalid; end if;
    else
      if query_text<>addr or addr !~ '[[:space:]](산[[:space:]]?)?[0-9]+(-[0-9]+)?$' then return invalid; end if;
      prefix := split_part(regexp_replace(regexp_replace(addr,'^대한민국[[:space:]]+',''),'[[:space:]]+',' ','g'),' ',1);
      if area<>(case prefix
          when '충청북도' then '충북' when '충청남도' then '충남'
          when '전라북도' then '전북' when '전라남도' then '전남'
          when '경상북도' then '경북' when '경상남도' then '경남'
          else regexp_replace(prefix,'(특별자치시|특별자치도|광역시|특별시|시|도)$','') end) then return invalid; end if;
    end if;
    insert into public.places(provider,name,address,category,created_by)
      values('manual',title,addr,rubric,auth.uid()) returning id into source_id;
  end if;

  insert into public.couple_places(couple_id,place_id,created_by,kind,visit_date,visit_time,memo,
    user_place_name,user_region_code,journal_address,journal_category,live_query,pending_category,category_deferred)
  values(space,source_id,auth.uid(),a->>'kind',day_value,(a->>'visitTime')::time,note,
    title,area,coalesce(addr,'미상'),rubric,query_text,rubric is null,a->>'category'='pending')
    returning * into cp;
  if cp.kind='visited' then return jsonb_build_object('ok',true,'id',cp.id,'kind',cp.kind); end if;
  return duribun.change_place_core('interest',jsonb_build_object('id',cp.id,'value',true),space,token);
end $$;
revoke all on function duribun.register_authored(jsonb,uuid,uuid) from public,anon,authenticated,service_role;

-- Leave every legacy write, including photo handling, intact. Apply the same
-- first-review revision rule to manually named places without a live query.
do $guard$
declare
  writer text := pg_get_functiondef('duribun.change_place(text,jsonb,uuid,uuid)'::regprocedure);
  dispatch text := $old$  if a?'autoCategory' and$old$;
  review text := pg_get_functiondef('duribun.write_first_rubric(jsonb,uuid,uuid)'::regprocedure);
  revision text := 'if journal.live_query is not null and';
begin
  if cardinality(string_to_array(writer,dispatch))<>2 or cardinality(string_to_array(review,revision))<>2 then
    raise exception 'Unexpected place registration or first-review definition';
  end if;
  execute replace(writer,dispatch,$new$  if a ?| array['userPlaceName','userRegionCode','visitTime'] then
    if act<>'register' then return duribun.fail('invalid'); end if;
    return duribun.register_authored(a,space,token);
  end if;
$new$ || dispatch);
  execute replace(review,revision,'if (journal.live_query is not null or journal.user_place_name is not null) and');
end $guard$;

-- A UI rollback may retain this migration. After the first authored record,
-- keep the card projection, nullable fields and deferred-source constraints.
