-- Retain all old rows. Never populate journal pins from provider coordinates.
-- The private schema and public.v2's per-couple lock remain the access boundary.
alter table public.couple_places
  add column pin_lat numeric(9,6),
  add column pin_lng numeric(9,6),
  add column memo text not null default '' check (length(memo)<=200),
  add column journal_name text,
  add column journal_address text,
  add column journal_category public.place_category,
  add constraint journal_pin_pair check (
    (pin_lat is null and pin_lng is null) or
    (pin_lat is not null and pin_lng is not null and pin_lat between 32 and 39 and pin_lng between 124 and 132.3)
  );
alter table duribun.photos
  add column category text not null default 'private' check (category in ('private','place')),
  add column from_candidate boolean not null default false;
update duribun.photos f set category='place'
  from public.review_photos old where old.id=f.id and old.kind='place_food';
alter table duribun.files add column staged_kind text;
-- NULL means the first edit of a pre-migration review still needs a snapshot.
alter table public.reviews add column previous_metrics jsonb;

insert into public.tags(category,label,sort_order)
select category::public.place_category,tag.label,tag.sort::integer
from (values
  ('restaurant',array['분위기','맛','서비스','가격','사진 명소','데이트 추천']),
  ('cafe',array['분위기','맛','서비스','가격','뷰','사진 명소']),
  ('activity',array['분위기','재미','예약 추천','사진 명소','데이트 추천','다시 가고 싶음'])
) as choices(category,labels)
cross join lateral unnest(labels) with ordinality tag(label,sort)
on conflict(category,label) do update set sort_order=excluded.sort_order;

create function duribun.rating_options(cat public.place_category)
returns table(key text,label text,pos int) language sql immutable as $$
  select k,l,n from (values
    ('restaurant','taste','맛',1),('restaurant','cleanliness','청결도',2),
    ('restaurant','value','가성비',3),('restaurant','satisfaction','만족도',4),
    ('cafe','coffee','커피맛',1),('cafe','dessert','디저트',2),('cafe','mood','분위기',3),
    ('cafe','seat_comfort','좌석편의',4),('cafe','satisfaction','만족도',5),
    ('activity','fun','재미',1),('activity','accessibility','접근성',2),
    ('activity','value','가성비',3),('activity','satisfaction','만족도',4)
  ) as choices(c,k,l,n) where c=cat::text
$$;

-- Final removal happens after the existing grace period or on re-registration.
-- A concurrent partner pick can restore the row and its files until then.
create function duribun.queue_candidate_photos() returns trigger language plpgsql as $$
begin
  if old.removed_at is not null then
    insert into duribun.files(path,space,due)
      select path,old.couple_id,clock_timestamp() from duribun.photos where place=old.id
      on conflict do nothing;
  end if;
  return old;
end $$;
create trigger queue_candidate_photos before delete on public.couple_places
  for each row execute function duribun.queue_candidate_photos();

-- Candidate images are shared only while a candidate. A visit must unlock both
-- reviews before any partner image can appear in a thumbnail, detail or download.
create view duribun.visible_photos as
select f.* from duribun.photos f join public.couple_places cp on cp.id=f.place
where cp.removed_at is null and (
  f.actor=auth.uid() or cp.kind='candidate' or
  (cp.kind='visited' and (select count(*) from public.reviews r
    where r.couple_place_id=cp.id and not r.incomplete)=2)
);

-- New provider matches keep the couple's own label/address/category separate
-- from the shared identifier, including when a business changes over time.
create view duribun.entries as
select cp.id,cp.couple_id,cp.kind,cp.visit_date,cp.created_at,cp.revision,
  cp.pin_lat,cp.pin_lng,cp.memo,p.provider_place_id,
  coalesce(cp.journal_name,p.name) as name,
  coalesce(cp.journal_address,nullif(p.road_address,''),p.address,'') as address,
  coalesce(cp.journal_category,p.category) as category
from public.couple_places cp join public.places p on p.id=cp.place_id
where cp.removed_at is null;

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
  case when own.id is not null then other.rating end as "partnerRating"
from duribun.entries cp
left join public.reviews own on own.couple_place_id=cp.id and own.author_id=auth.uid() and not own.incomplete
left join public.reviews other on other.couple_place_id=cp.id and other.author_id<>auth.uid() and not other.incomplete;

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
  'tags',array(select jsonb_build_object('id',id,'label',label) from public.tags
    where category is null or category=c.category
      or id in (select t.tag_id from visible v join public.review_tags t on t.review_id=v.id)
    order by sort_order,label),
  'place',(to_jsonb(c)-'couple_id'-'latest'-'created_at') ||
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

create or replace function duribun.change_place(act text,a jsonb,space uuid,token uuid)
returns jsonb language plpgsql as $$
declare
  actor_id uuid := auth.uid();
  target uuid := (a->>'id')::uuid;
  cp public.couple_places;
  source_id uuid;
  provider_id text := nullif(btrim(a->>'providerId'),'');
  nm text := btrim(case when provider_id is null then a->>'name' else a->>'userName' end);
  addr text := btrim(case when provider_id is null then a->>'address' else a->>'userAddress' end);
  category_id public.place_category := (a->>'category')::public.place_category;
  day_value date;
  today date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
  lat numeric;
  lng numeric;
  note text := coalesce(btrim(a->>'memo'),'');
  body text := regexp_replace(a->>'comment','^[[:space:]]+|[[:space:]]+$','','g');
  categories jsonb := coalesce(a->'photoCategories','{}');
  metric_count int;
  score numeric;
  tag_ids uuid[];
  rid uuid;
  path_value text := a->>'path';
  pieces int := coalesce((a->>'parts')::int,0);
  success jsonb := '{"ok":true}';
  invalid jsonb := duribun.fail('invalid');
begin
  if act='visit' or (act='register' and a->>'kind'='visited') or (act='updatePlace' and a?'date') then
    -- An omitted date is a one-tap visit today. Explicit JSON null means unknown.
    if not a?'date' then
      day_value := today;
    elsif a->'date'<>'null'::jsonb then
      if a->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return invalid; end if;
      day_value := (a->>'date')::date;
      if day_value>today then return invalid; end if;
    end if;
  end if;
  if act in ('register','updatePlace') then
    if a?'memo' and (jsonb_typeof(a->'memo')<>'string' or length(note)>200) then return invalid; end if;
    if a?'pin' and a->'pin'<>'null'::jsonb then
      if jsonb_typeof(a->'pin'->'latitude') is distinct from 'number'
        or jsonb_typeof(a->'pin'->'longitude') is distinct from 'number' then return invalid; end if;
      lat := (a->'pin'->>'latitude')::numeric;
      lng := (a->'pin'->>'longitude')::numeric;
      if lat not between 32 and 39 or lng not between 124 and 132.3 then return invalid; end if;
    end if;
  end if;
  if act='register' then
    if not coalesce(length(nm) between 1 and 80 and length(addr) between 1 and 150
      and category_id is not null and a->>'kind' in ('visited','candidate'),false) then return invalid; end if;
    if provider_id is not null and (length(provider_id)>128 or length(a->>'providerUrl')>512) then return invalid; end if;
    insert into public.places(provider,provider_place_id,name,address,category,created_by,place_url)
    values(case when provider_id is null then 'manual' else 'kakao' end::public.place_provider,
      provider_id,coalesce(provider_id,nm),case when provider_id is null then addr end,category_id,actor_id,
      case when provider_id is not null then a->>'providerUrl' end)
    on conflict(provider,provider_place_id) where provider_place_id is not null do nothing returning id into source_id;
    if source_id is null then
      select id into source_id from public.places where provider='kakao' and provider_place_id=provider_id;
    end if;
    select * into cp from public.couple_places where couple_id=space and place_id=source_id;
    if found and cp.removed_at is not null then
      delete from public.couple_places where id=cp.id;
      cp.id := null;
    end if;
    if cp.id is not null then
      if cp.kind='visited' then
        return duribun.fail('visited') || jsonb_build_object('id',cp.id,'kind',cp.kind,'date',cp.visit_date,'existing',true);
      elsif a->>'kind'='visited' then
        return duribun.fail('existing_candidate') || jsonb_build_object('id',cp.id,'kind',cp.kind);
      end if;
    else
      insert into public.couple_places(couple_id,place_id,created_by,kind,visit_date,
        pin_lat,pin_lng,memo,journal_name,journal_address,journal_category)
        values(space,source_id,actor_id,a->>'kind',day_value,lat,lng,note,nm,addr,category_id) returning * into cp;
      if cp.kind='visited' then return success || jsonb_build_object('id',cp.id,'kind',cp.kind); end if;
    end if;
    target := cp.id;
    act := 'interest';
    a := a || '{"value":true}'::jsonb;
  else
    select * into cp from public.couple_places where id=target and couple_id=space
      and (removed_at is null or (act='interest' and a->'value'='true'::jsonb
        and removed_at>clock_timestamp()-interval '5 minutes'));
    if not found then return duribun.fail('not_found'); end if;
  end if;
  if act='interest' then
    if cp.kind='visited' then return duribun.fail('visited'); end if;
    if a->'value'='true'::jsonb then
      insert into duribun.interests(place,actor) values(target,actor_id) on conflict do nothing;
      update public.couple_places set kind='candidate',removed_at=null,revision=revision+1 where id=target;
    elsif a->'value'='false'::jsonb and cp.kind='candidate' then
      if not exists(select from duribun.interests where place=target and actor<>actor_id) then
        if a->'confirmed' is distinct from 'true'::jsonb then return duribun.fail('confirm_removal'); end if;
        delete from duribun.interests where place=target;
        update public.couple_places set removed_at=clock_timestamp(),revision=revision+1 where id=target;
        return success || '{"removed":true}'::jsonb;
      end if;
      delete from duribun.interests where place=target and actor=actor_id;
      update public.couple_places set revision=revision+1 where id=target;
    else return invalid;
    end if;
    return success || jsonb_build_object('id',target,'kind','candidate');
  end if;
  if act='undo' and (exists(select from public.reviews where couple_place_id=target)
    or exists(select from duribun.photos where place=target and not from_candidate)) then return duribun.fail('has_data'); end if;
  -- Two authors may submit from the same snapshot. A stale edit by the same
  -- author must never overwrite a newer save or resurrect a deleted review.
  if (act in ('visit','undo','updatePlace') and cp.revision is distinct from (a->>'version')::int)
    or (act in ('review','deleteReview') and
      (not coalesce((a->>'version')::int between 1 and cp.revision,false)
        or exists(select from duribun.review_versions v where v.place=cp.id and v.actor=actor_id
          and v.changed_at>(a->>'version')::int))) then
    return duribun.fail('conflict') || jsonb_build_object('date',cp.visit_date,'version',cp.revision);
  end if;
  if act='updatePlace' then
    if not (a ?| array['memo','date','pin']) or (a?'date' and cp.kind<>'visited') then return invalid; end if;
    update public.couple_places set
      pin_lat=case when a?'pin' then lat else pin_lat end,
      pin_lng=case when a?'pin' then lng else pin_lng end,
      memo=case when a?'memo' then note else memo end,
      visit_date=case when a?'date' then day_value else visit_date end,
      revision=revision+1 where id=target;
    return success || jsonb_build_object('id',target,'kind',cp.kind);
  end if;
  if act='visit' then
    update public.couple_places set kind='visited',visit_date=day_value,
      from_candidate=cp.from_candidate or cp.kind='candidate',revision=revision+1 where id=target;
    return success || jsonb_build_object('id',target,'kind','visited');
  end if;
  if cp.kind<>'visited' and not (cp.kind='candidate' and act in ('stagePhoto','addPhoto','deletePhoto')) then
    return invalid;
  end if;
  case act
  when 'undo' then
    if cp.from_candidate then
      update public.couple_places set kind='candidate',visit_date=null,from_candidate=false,
        revision=revision+1 where id=target;
    else
      delete from public.couple_places where id=target;
      delete from public.places where id=cp.place_id and provider='manual'
        and not exists(select from public.couple_places where place_id=cp.place_id);
    end if;
    return success || jsonb_build_object('restored',cp.from_candidate);
  when 'review' then
    select category into category_id from duribun.entries where id=cp.id;
    if jsonb_typeof(a->'metrics') is distinct from 'array'
      or jsonb_typeof(a->'tagIds') is distinct from 'array'
      or jsonb_typeof(a->'comment') is distinct from 'string'
      or length(body) not between 1 and 40 or body ~ '[[:cntrl:]]'
      or jsonb_typeof(categories)<>'object' then return invalid; end if;
    tag_ids := array(select jsonb_array_elements_text(a->'tagIds')::uuid);
    if cardinality(tag_ids)<1 or cardinality(tag_ids)<>(select count(*) from public.tags t
      where t.id=any(tag_ids) and (t.category is null or t.category=category_id)) then return invalid; end if;
    -- Client totals and ordering are untrusted. Match the complete category
    -- rubric once, reject duplicates, then round the mean with numeric arithmetic.
    select count(distinct opt.key),round(avg((m->>'score')::numeric),1)
      into metric_count,score
      from jsonb_array_elements(a->'metrics') m
      join duribun.rating_options(category_id) opt on opt.label=m->>'label'
      where jsonb_typeof(m->'score')='number' and (m->>'score')::numeric between 0.5 and 5
        and mod((m->>'score')::numeric,0.5)=0;
    if metric_count<>jsonb_array_length(a->'metrics')
      or metric_count<>(select count(*) from duribun.rating_options(category_id)) then return invalid; end if;
    if (select count(*) from duribun.photos where place=target and actor=actor_id) not between 1 and 10 then
      return duribun.fail('photo_required');
    end if;
    if exists(select from jsonb_each_text(categories) x where x.value is null or x.value not in ('place','private')
      or not exists(select from duribun.photos f where f.place=target and f.actor=actor_id and f.id::text=x.key))
      then return invalid; end if;
    insert into public.reviews(couple_place_id,author_id,rating,one_line_review,previous_metrics)
    values(target,actor_id,score,body,'[]')
    on conflict(couple_place_id,author_id) do update set
      previous_rating=case when reviews.previous_metrics is null then coalesce(reviews.previous_rating,reviews.rating)
        else reviews.previous_rating end,
      previous_metrics=coalesce(reviews.previous_metrics,(select jsonb_agg(jsonb_build_object(
        'key',rating_key,'label',rating_label,'score',rr.score)) from public.review_ratings rr
        where rr.review_id=reviews.id),'[]'),
      rating=excluded.rating,one_line_review=excluded.one_line_review,incomplete=false,legacy=false,
      edited=reviews.edited or (not reviews.incomplete and exists(select from public.reviews
        where couple_place_id=target and author_id<>actor_id and not incomplete))
    returning id into rid;
    delete from public.review_tags where review_id=rid;
    insert into public.review_tags(review_id,tag_id) select rid,unnest(tag_ids);
    delete from public.review_ratings where review_id=rid;
    insert into public.review_ratings(review_id,rating_key,rating_label,score)
      select rid,opt.key,opt.label,(m->>'score')::numeric from jsonb_array_elements(a->'metrics') m
        join duribun.rating_options(category_id) opt on opt.label=m->>'label';
    update duribun.photos f set category=categories->>f.id::text
      where f.place=target and f.actor=actor_id and categories ? f.id::text;
  when 'deleteReview' then
    delete from public.reviews where author_id=actor_id and couple_place_id=target;
    if not found then return duribun.fail('not_found'); end if;
  when 'stagePhoto','addPhoto' then
    if path_value is distinct from 'v2/'||actor_id||'/'||token||'.webp' or pieces not between 0 and 4 then
      return invalid;
    end if;
    if (select count(*) from duribun.photos where place=target and actor=actor_id)>=10 then return duribun.fail('photo_limit'); end if;
    if act='stagePhoto' then
      if exists(select from duribun.files f where f.path=path_value and
        (f.target is distinct from cp.id or f.staged_kind is distinct from cp.kind or f.due<=clock_timestamp()))
        or exists(select from duribun.photos where path=path_value) then return duribun.fail('conflict'); end if;
      insert into duribun.files(path,space,target,due,staged_kind)
        select path_value||case when n<0 then '' else '.'||n end,cp.couple_id,cp.id,clock_timestamp()+interval '1 hour',cp.kind
        from generate_series(-1,pieces-1) n on conflict do nothing;
      return success;
    end if;
    if not exists(select from storage.objects where bucket_id='review-photos' and name=path_value) then
      return duribun.fail('missing_file');
    end if;
    delete from duribun.files f where f.path=path_value and f.target=cp.id and f.space=cp.couple_id
      and f.due>clock_timestamp() and f.staged_kind=cp.kind;
    if not found then return duribun.fail('missing_file'); end if;
    insert into duribun.photos(place,actor,path,from_candidate)
      values(target,actor_id,path_value,cp.kind='candidate');
  when 'deletePhoto' then
    if exists(select from public.reviews where couple_place_id=target and author_id=actor_id
        and previous_metrics is not null)
      and exists(select from duribun.photos where place=target and actor=actor_id and id=(a->>'photoId')::uuid)
      and (select count(*) from duribun.photos where place=target and actor=actor_id)=1 then
      return duribun.fail('photo_required');
    end if;
    delete from duribun.photos where id=(a->>'photoId')::uuid and actor=actor_id and place=target
      returning path into path_value;
    if not found then return duribun.fail('not_found'); end if;
    delete from public.review_photos where storage_path=path_value;
    insert into duribun.files(path,space,due) values(path_value,space,clock_timestamp());
  else return invalid;
  end case;
  if act in ('review','deleteReview') then
    insert into duribun.review_versions values(target,actor_id,cp.revision+1)
    on conflict(place,actor) do update set changed_at=excluded.changed_at;
  end if;
  update public.couple_places set revision=revision+1 where id=target;
  return success || jsonb_build_object('id',target);
end $$;

create or replace function public.v2(p_action text,p_input jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  u uuid := auth.uid();
  a jsonb := p_input;
  token uuid;
  c public.couples;
  owner_profile public.profiles;
  partner_profile jsonb;
  state_value text;
  moment timestamptz;
  code text := upper(btrim(a->>'code'));
  success jsonb := '{"ok":true}';
  invalid jsonb := duribun.fail('invalid');
  output jsonb;
  old duribun.receipts;
begin
  if u is null then return duribun.fail('forbidden'); end if;
  if jsonb_typeof(a) is distinct from 'object' or octet_length(a::text)>20000 then return invalid; end if;
  -- All changes take the same locks in user -> couple order. Serializes
  -- competing joins, cancellation, final upload links and disconnects.
  select * into owner_profile from public.profiles where id=u for update;
  if not found then return duribun.fail('forbidden'); end if;
  select s.* into c from public.couples s join public.couple_members m on m.couple_id=s.id
    where m.user_id=u for update of s;
  moment := clock_timestamp();
  if c.id is null then state_value := 'none';
  elsif c.status='disconnect_pending' then
    state_value := case when c.delete_after>moment then 'locked' else 'deleting' end;
  else
    select jsonb_build_object('displayName',p.display_name,'avatarUrl',p.avatar_url)
      into partner_profile from public.profiles p join public.couple_members m on m.user_id=p.id
      where m.couple_id=c.id and p.id<>u;
    state_value := case when found then 'active' else 'waiting' end;
  end if;
  if p_action='state' then
    output := success || jsonb_build_object('status',state_value,'now',moment,'coupleId',c.id);
    if state_value in ('locked','deleting') then
      return output || jsonb_build_object('requestedAt',c.disconnect_requested_at,'deleteAfter',c.delete_after);
    end if;
    return output || jsonb_build_object('name',c.name,'code',case when state_value='waiting' then c.invite_code end,
      'canCancelInvite',state_value='waiting' and coalesce(c.invite_owner=u,false),
      'self',jsonb_build_object('id',u,'email',owner_profile.email,'displayName',owner_profile.display_name,
        'avatarUrl',owner_profile.avatar_url),'partner',partner_profile);
  end if;
  if state_value in ('locked','deleting') and p_action not in ('disconnect','restore','receipt') then
    return duribun.fail('locked');
  end if;
  if p_action in ('list','match','detail','photo') then
    if state_value<>'active' then return duribun.fail('forbidden'); end if;
    case p_action
    when 'list' then return duribun.browse(c.id,a);
    when 'detail' then
      if exists(select from public.couple_places where couple_id=c.id and removed_at is null and id=(a->>'id')::uuid) then
        return duribun.details((a->>'id')::uuid);
      end if;
      return duribun.fail('not_found');
    when 'photo' then
      if exists(select from duribun.visible_photos f join public.couple_places cp on cp.id=f.place
        where cp.couple_id=c.id and f.path=a->>'path') then return success; end if;
      return duribun.fail('not_found');
    when 'match' then
      return success || jsonb_build_object('matches',array(
        select jsonb_build_object('id',p.id,'kind',p.kind,'providerId',p.provider_place_id,
          'name',p.name,'address',coalesce(p.address,''))
        from duribun.entries p
        where p.couple_id=c.id and ((a->'providerIds') ? p.provider_place_id or
          (length(btrim(a->>'name'))>0 and (position(lower(btrim(a->>'name')) in lower(p.name))>0
            or position(lower(p.name) in lower(a->>'name'))>0
            or lower(p.address)=lower(a->>'address')))) order by p.created_at desc limit 20));
    end case;
  end if;
  token := (a->>'requestId')::uuid;
  if token is null then return invalid; end if;
  select * into old from duribun.receipts r where r.actor=u and r.token=(a->>'requestId')::uuid;
  if p_action='receipt' then
    if state_value in ('locked','deleting') and old.action is distinct from 'disconnect' then
      return duribun.fail('locked');
    end if;
    return success || jsonb_strip_nulls(jsonb_build_object('result',old.result));
  end if;
  if old.actor is not null then
    if old.action<>p_action then return duribun.fail('conflict'); end if;
    return old.result;
  end if;
  output := success;
  case p_action
  when 'create' then
    if state_value='waiting' then return success; end if;
    if state_value<>'none' then return duribun.fail('already_member'); end if;
    if not coalesce(length(btrim(a->>'name')) between 1 and 20,false) then return invalid; end if;
    insert into public.couples(name,invite_code,friend_code,invite_owner)
      values(btrim(a->>'name'),public.generate_public_code(),public.generate_public_code(),u)
      returning * into c;
    insert into public.couple_members values(c.id,u,default);
  when 'join' then
    if code is null or code !~ '^[A-Z0-9]{6}$' then return invalid; end if;
    if code=c.invite_code then return duribun.fail('self_code'); end if;
    if state_value<>'none' then return duribun.fail('already_member'); end if;
    select * into c from public.couples where invite_code=code for update;
    if not found then return duribun.fail('not_found'); end if;
    if c.status<>'active' then return duribun.fail('locked'); end if;
    if (select count(*) from public.couple_members where couple_id=c.id)<>1 then return duribun.fail('full'); end if;
    insert into public.couple_members values(c.id,u,default);
    update public.couples set invite_owner=null where id=c.id;
  when 'cancelInvite' then
    if state_value='active' then return duribun.fail('connected'); end if;
    if c.invite_owner is distinct from u or c.id is distinct from (a->>'coupleId')::uuid
      or state_value<>'waiting' then return duribun.fail('forbidden'); end if;
    delete from public.couples where id=c.id;
    return success;
  when 'disconnect','restore' then
    if c.id is null or c.id is distinct from (a->>'coupleId')::uuid then return duribun.fail('forbidden'); end if;
    if p_action='disconnect' then
      if state_value='waiting' then return duribun.fail('forbidden'); end if;
      if state_value<>'active' then return success; end if;
      moment := clock_timestamp();
      update public.couples set status='disconnect_pending',disconnect_requested_at=moment,
        disconnect_requested_by=u,delete_after=moment+interval '168 hours' where id=c.id;
    else
      update public.couples set status='active',disconnect_requested_at=null,disconnect_requested_by=null,
        delete_after=null where id=c.id and status='disconnect_pending' and delete_after>clock_timestamp();
      if not found then return duribun.fail('expired'); end if;
    end if;
  when 'profile' then
    if not coalesce(length(btrim(a->>'displayName')) between 1 and 20,false)
      or (a->>'avatarUrl' not like 'https://%') then return invalid; end if;
    update public.profiles set display_name=btrim(a->>'displayName'),
      avatar_url=case when a?'avatarUrl' then a->>'avatarUrl' else avatar_url end where id=u;
  else
    if state_value<>'active' then return duribun.fail('forbidden'); end if;
    output := duribun.change_place(p_action,a,c.id,token);
  end case;
  if output->>'ok'='true' and p_action<>'stagePhoto' then
    insert into duribun.receipts values(u,token,c.id,p_action,output);
  end if;
  return output;
exception
  when unique_violation then return duribun.fail('duplicate_code');
  when data_exception or check_violation or not_null_violation then return duribun.fail('invalid');
end $$;
revoke all on function public.v2(text,jsonb) from public,anon;
grant execute on function public.v2(text,jsonb) to authenticated;
