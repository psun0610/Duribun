-- New Kakao picks may defer the couple's rubric until someone submits an
-- actual review. Never copy a provider suggestion into either category column.
-- The only new nullable source is an ID-only Kakao reference. Existing names,
-- manual entries, reviews and user-selected rubrics are not rewritten.
alter table public.places
  alter column category drop not null,
  add constraint category_or_kakao_reference check (
    category is not null or (provider='kakao' and provider_place_id is not null
      and provider_place_id ~ '^[0-9]{1,128}$' and name=provider_place_id
      and provider_category_name is null and place_url is null
      and address is null and road_address is null and latitude is null and longitude is null)
  );
alter table public.couple_places
  add column pending_category boolean not null default false,
  add constraint pending_category_is_live check (
    not pending_category or (live_query is not null and journal_category is null)
  );

-- Never inherit an unrelated couple's classification via the shared place.
create or replace view duribun.entries as
select cp.id,cp.couple_id,cp.kind,cp.visit_date,cp.created_at,cp.revision,
  cp.pin_lat,cp.pin_lng,cp.memo,p.provider_place_id,
  coalesce(cp.journal_name,p.name) as name,
  coalesce(cp.journal_address,nullif(p.road_address,''),p.address,'') as address,
  case when not cp.pending_category then coalesce(cp.journal_category,p.category) end as category
from public.couple_places cp join public.places p on p.id=cp.place_id
where cp.removed_at is null;

create or replace function duribun.browse(space uuid,args jsonb) returns jsonb language sql stable as $$
with cards as materialized (select * from duribun.cards where couple_id=space),
filtered as (
  select * from cards where kind=args->>'kind'
    and (coalesce(args->>'region','')='' or region=args->>'region')
    and (coalesce(args->>'category','')='' or category::text=args->>'category')
    and case coalesce(args->>'filter','all')
      when 'all' then true when 'mine' then mine and not partner when 'partner' then partner and not mine
      when 'both' then mine and partner when 'unrated' then not "myRated" else false end
), page as (
  select * from filtered order by date desc nulls last,(mine and partner) desc,latest desc nulls last,
    created_at desc,id limit 20 offset greatest(0,(args->>'offset')::int)
)
select jsonb_build_object('ok',true,
  'items',array(select (to_jsonb(p)-'couple_id'-'created_at'-'latest') ||
    case when p.category is null then '{"autoCategory":true}'::jsonb else '{}'::jsonb end from page p),
  'regions',array(select distinct region from cards where kind=args->>'kind' order by region),
  'total',(select count(*) from filtered),
  'hasMore',(select count(*) from filtered)>20+greatest(0,(args->>'offset')::bigint),
  'counts',(select jsonb_build_object('visited',count(*) filter(where kind='visited'),
    'candidate',count(*) filter(where kind='candidate'),'legacy',count(*) filter(where kind='legacy')) from cards))
$$;

create or replace function duribun.details(target uuid) returns jsonb language sql stable as $$
with card as (select * from duribun.cards where id=target),
visible as (
  select r.* from public.reviews r,card c
  where r.couple_place_id=c.id and (r.author_id=auth.uid() or (c."myRated" and c."partnerRated" and not r.incomplete))
), summaries as (
  select r.author_id,r.rating,jsonb_build_object('rating',r.rating,'comment',r.one_line_review,
    'edited',r.edited,'legacy',r.legacy,'incomplete',r.incomplete,'previousRating',r.previous_rating,
    'tagIds',array(select tag_id from public.review_tags where review_id=r.id),
    'metrics',array(select jsonb_build_object('label',rating_label,'score',score)
      from public.review_ratings rr
      left join duribun.rating_options((select category from card)) opt on opt.key=rr.rating_key
      where rr.review_id=r.id order by opt.pos,rr.rating_key)) as body
  from visible r
)
select jsonb_build_object('ok',true,
  'tags',array(select jsonb_build_object('id',id,'label',label) ||
      case when c.category is null then jsonb_build_object('category',category) else '{}'::jsonb end
    from public.tags
    where c.category is null or category is null or category=c.category
      or id in (select t.tag_id from visible v join public.review_tags t on t.review_id=v.id)
    order by sort_order,label),
  'place',(to_jsonb(c)-'couple_id'-'latest'-'created_at') ||
    case when c.category is null then '{"autoCategory":true}'::jsonb else '{}'::jsonb end ||
    jsonb_build_object('photos',array(select jsonb_build_object('id',id,'path',path,'mine',actor=auth.uid(),'category',category)
      from duribun.visible_photos where place=target order by added,id),
      'fromCandidate',cp.from_candidate,
      'canUndo',c.kind='visited' and not exists(select from duribun.photos where place=target and not from_candidate)
        and not exists(select from public.reviews where couple_place_id=target),
      'commonTags',array(select t.label from visible v join public.review_tags rt on rt.review_id=v.id
        join public.tags t on t.id=rt.tag_id group by t.id having count(*)=2 order by t.label))
    || jsonb_strip_nulls(jsonb_build_object(
      'myReview',(select body from summaries where author_id=auth.uid()),
      'partnerReview',(select body from summaries where author_id<>auth.uid()),
      'average',(select round(avg(rating),1) from summaries having count(*)=2))))
from card c join public.couple_places cp on cp.id=c.id
$$;

-- Match the entire, unordered metric set, including cardinality. A shared
-- label such as 만족도, or a client category hint, cannot choose the rubric.
create function duribun.metric_category(metrics jsonb)
returns public.place_category language sql stable as $$
  select case when count(*)=1 then (array_agg(cat))[1] end
  from unnest(enum_range(null::public.place_category)) cats(cat)
  where (select array_agg(label order by label) from duribun.rating_options(cat)) =
    (select array_agg(m->>'label' order by m->>'label') from jsonb_array_elements(metrics) m)
$$;

-- public.v2 already holds the couple lock. The core writer validates scores,
-- comments, tags, photos, the actor and revision, then increments the revision.
-- It can return an error without raising, so use a subtransaction to roll
-- back the tentative rubric (including updated_at) on every failed review.
create function duribun.write_first_rubric(a jsonb,space uuid,token uuid)
returns jsonb language plpgsql as $$
declare
  target uuid := (a->>'id')::uuid;
  journal public.couple_places;
  rubric public.place_category;
  result jsonb;
begin
  select * into journal from public.couple_places
    where id=target and couple_id=space and kind='visited' and removed_at is null;
  if not found then
    return duribun.change_place_core('review',a,space,token);
  end if;
  if not journal.pending_category then
    -- Two first reviews can use the same revision. A compatible second
    -- submission remains valid. Ask an incompatible writer to reload.
    if journal.live_query is not null and (a->>'version')::int < journal.revision
      and jsonb_typeof(a->'metrics')='array' then
      rubric := duribun.metric_category(a->'metrics');
      if rubric <> journal.journal_category then
        return duribun.fail('conflict') || jsonb_build_object('version',journal.revision);
      end if;
    end if;
    return duribun.change_place_core('review',a,space,token);
  end if;
  if jsonb_typeof(a->'metrics') is distinct from 'array' then return duribun.fail('invalid'); end if;
  rubric := duribun.metric_category(a->'metrics');
  if rubric is null then return duribun.fail('invalid'); end if;
  begin
    update public.couple_places set journal_category=rubric,pending_category=false
      where id=target and couple_id=space and pending_category;
    if not found then return duribun.fail('conflict'); end if;
    result := duribun.change_place_core('review',a,space,token);
    if result->>'ok' is distinct from 'true' then
      raise exception using errcode='DUR01', message='review rejected';
    end if;
  exception when sqlstate 'DUR01' then
    return result;
  end;
  return result;
end $$;

-- Only the registration steps requiring a category differ from the regular
-- writer. Reuse the interest transition, including its normal revision rules.
create function duribun.register_pending(a jsonb,space uuid,token uuid)
returns jsonb language plpgsql as $$
declare
  provider_id text := a->>'providerId';
  source_id uuid;
  cp public.couple_places;
  day_value date;
  today date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
  note text := coalesce(btrim(a->>'memo'),'');
  invalid jsonb := duribun.fail('invalid');
begin
  if not coalesce(a->>'kind' in ('visited','candidate'),false)
    or (a?'memo' and (jsonb_typeof(a->'memo')<>'string' or length(note)>200)) then
    return invalid;
  end if;
  if a->>'kind'='visited' then
    if not (a?'date') then day_value := today;
    elsif a->'date'<>'null'::jsonb then
      if a->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return invalid; end if;
      day_value := (a->>'date')::date;
      if day_value>today then return invalid; end if;
    end if;
  end if;
  insert into public.places(provider,provider_place_id,name,created_by)
    values('kakao',provider_id,provider_id,auth.uid())
    on conflict(provider,provider_place_id) where provider_place_id is not null do nothing;
  select id into strict source_id from public.places where provider='kakao' and provider_place_id=provider_id;
  delete from public.couple_places where couple_id=space and place_id=source_id and removed_at is not null;
  select * into cp from public.couple_places where couple_id=space and place_id=source_id;
  if not found then
    insert into public.couple_places(couple_id,place_id,created_by,kind,visit_date,
      memo,journal_name,journal_address,live_query,pending_category)
    values(space,source_id,auth.uid(),a->>'kind',day_value,note,
      '카카오맵 장소','미상',btrim(a->>'liveQuery'),true) returning * into cp;
    if cp.kind='visited' then return jsonb_build_object('ok',true,'id',cp.id,'kind',cp.kind); end if;
  elsif cp.kind='visited' then
    return duribun.fail('visited') || jsonb_build_object('id',cp.id,'kind',cp.kind,'date',cp.visit_date,'existing',true);
  elsif a->>'kind'='visited' then
    return duribun.fail('existing_candidate') || jsonb_build_object('id',cp.id,'kind',cp.kind);
  end if;
  return duribun.change_place_core('interest',jsonb_build_object('id',cp.id,'value',true),space,token);
end $$;

create or replace function duribun.change_place(act text,a jsonb,space uuid,token uuid)
returns jsonb language plpgsql as $$
declare
  query_text text;
  provider_id text;
  existing_id uuid;
  result jsonb;
begin
  if a?'autoCategory' and (act<>'register' or a->'autoCategory' is distinct from 'true'::jsonb
      or a?'category' or not (a?'liveQuery') or a->>'providerId' is null) then
    return duribun.fail('invalid');
  end if;
  if act='review' and not (a?'liveQuery') then
    return duribun.write_first_rubric(a,space,token);
  end if;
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
    if a?'autoCategory' then
      return duribun.register_pending(a,space,token);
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

revoke all on function duribun.metric_category(jsonb),
  duribun.write_first_rubric(jsonb,uuid,uuid),
  duribun.register_pending(jsonb,uuid,uuid),
  duribun.change_place(text,jsonb,uuid,uuid) from public,anon,authenticated,service_role;
