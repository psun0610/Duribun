-- v2 is a cutover. Stop v1 writers and inventory Storage before applying.
create schema duribun;
revoke all on schema duribun from public,anon,authenticated;
-- Only remove application privileges. Leave extensions and profile setup alone.
do $$
declare obj regprocedure;
begin
  for obj in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
    and proname=any(array['is_couple_member_any_status','is_couple_member','current_couple_id',
      'are_friend_couples','couple_place_review_count','couple_place_has_public_photo',
      'is_couple_place_public_ready','is_couple_place_explore_ready','generate_public_code',
      'create_couple','join_couple_by_invite_code','regenerate_friend_code',
      'create_friendship_by_friend_code','request_couple_disconnect','cancel_couple_disconnect',
      'delete_expired_disconnected_couples','register_kakao_couple_place','register_manual_couple_place'])
  loop
    execute format('revoke execute on function %s from public,anon,authenticated,service_role',obj);
  end loop;
end $$;
-- Disable the old service job even for an owner running a legacy cron schedule.
drop function public.delete_expired_disconnected_couples();
revoke all on public.couples,public.couple_members,public.places,public.couple_places,
  public.reviews,public.review_ratings,public.review_tags,public.review_photos,
  public.couple_friendships,public.friend_couple_filters,public.couple_member_profiles,
  public.friend_couple_place_summaries,public.explore_couple_place_summaries,
  public.friend_couple_filter_summaries from public,anon,authenticated;
-- Defense in depth if a later project grant restores table privileges.
do $$
declare relation text;
begin
  foreach relation in array array['couples','couple_members','places','couple_places',
    'reviews','review_ratings','review_tags','review_photos','couple_friendships','friend_couple_filters']
  loop
    execute format('create policy rpc_only on public.%I as restrictive for all to anon,authenticated using(false) with check(false)',relation);
  end loop;
end $$;
drop policy "review photo objects select visible" on storage.objects;
drop policy "review photo objects insert own folder" on storage.objects;
drop policy "review photo objects update owner" on storage.objects;
drop policy "review photo objects delete owner" on storage.objects;
create policy private_review_objects on storage.objects as restrictive for all to anon,authenticated
  using(bucket_id<>'review-photos') with check(bucket_id<>'review-photos');
update storage.buckets set public=false where id='review-photos';

alter table public.couples add column invite_owner uuid references public.profiles;
alter table public.couple_places
  add column kind text not null default 'legacy' check(kind in ('legacy','candidate','visited')),
  add column visit_date date,
  add column revision int not null default 1,
  add column from_candidate boolean not null default false;
alter table public.couple_places add constraint no_public_share check(not is_public) not valid;
update public.couple_places set is_public=false where is_public;
alter table public.couple_places validate constraint no_public_share;

-- The last removal leaves a short-lived marker for a concurrent partner add.
-- A stale visit, search or detail must not revive it.
alter table public.couple_places add column removed_at timestamptz;
create table duribun.review_versions(
  place uuid references public.couple_places on delete cascade,
  actor uuid references public.profiles on delete cascade,
  changed_at int not null,
  primary key(place,actor)
);
alter table duribun.review_versions enable row level security;

-- Keep ratings linked to their original review. Retain the pre-edit snapshot
-- separately so a replacement star never changes an old metric's meaning.
alter table public.reviews
  add column legacy boolean not null default true,
  add column incomplete boolean not null default false,
  add column edited boolean not null default false,
  add column previous_rating numeric;
update public.reviews r set previous_rating=rating,
  incomplete = btrim(one_line_review)='' or
    not exists(select from public.review_photos where review_id=r.id) or
    not exists(select from public.review_tags where review_id=r.id) or
    not exists(select from public.review_ratings where review_id=r.id);
alter table public.reviews alter column legacy set default false;
update public.couple_places cp set kind='visited'
  where exists(select from public.reviews r where r.couple_place_id=cp.id);

create table duribun.interests(
  place uuid references public.couple_places on delete cascade,
  actor uuid references public.profiles on delete cascade,
  added timestamptz not null default clock_timestamp(),
  primary key(place,actor)
);
-- Interests remain dormant during visits and reactivate only on undo.
create table duribun.photos(
  id uuid primary key default gen_random_uuid(),
  place uuid not null references public.couple_places on delete cascade,
  actor uuid not null references public.profiles,
  path text not null unique,
  added timestamptz not null default clock_timestamp()
);
create index photos_latest on duribun.photos(place,added desc,id desc);
insert into duribun.photos
select f.id,r.couple_place_id,r.author_id,f.storage_path,f.created_at
from public.review_photos f join public.reviews r on r.id=f.review_id;

create table duribun.files(
  path text primary key,
  space uuid not null references public.couples,
  target uuid,
  due timestamptz not null
);
create index files_due on duribun.files(due);
create table duribun.receipts(
  actor uuid references public.profiles on delete cascade,
  token uuid,
  space uuid references public.couples on delete cascade,
  action text not null,
  result jsonb not null,
  primary key(actor,token)
);
alter table duribun.interests enable row level security;
alter table duribun.photos enable row level security;
alter table duribun.files enable row level security;
alter table duribun.receipts enable row level security;

create view duribun.cards as
select cp.id,cp.couple_id,cp.kind,cp.visit_date as date,cp.created_at,cp.revision as version,
  p.name,coalesce(nullif(p.road_address,''),p.address,'') as address,p.category,
  coalesce(nullif(split_part(btrim(coalesce(nullif(p.road_address,''),p.address)), ' ',1),''),'미상') as region,
  exists(select from duribun.interests where place=cp.id and actor=auth.uid()) and cp.kind='candidate' as mine,
  exists(select from duribun.interests where place=cp.id and actor<>auth.uid()) and cp.kind='candidate' as partner,
  (select max(added) from duribun.interests where place=cp.id) as latest,
  exists(select from public.reviews where couple_place_id=cp.id and author_id=auth.uid() and not incomplete) as "myRated",
  exists(select from public.reviews where couple_place_id=cp.id and author_id<>auth.uid() and not incomplete) as "partnerRated",
  (select path from duribun.photos where place=cp.id order by added desc,id desc limit 1) as thumbnail
from public.couple_places cp join public.places p on p.id=cp.place_id where cp.removed_at is null;

create function duribun.details(target uuid) returns jsonb language sql stable as $$
with card as (select * from duribun.cards where id=target),
visible as (
  select r.* from public.reviews r,card c
  where r.couple_place_id=c.id and (r.author_id=auth.uid() or (c."myRated" and c."partnerRated" and not r.incomplete))
), summaries as (
  select r.author_id,r.rating,jsonb_build_object('rating',r.rating,'comment',r.one_line_review,
    'edited',r.edited,'legacy',r.legacy,'incomplete',r.incomplete,'previousRating',r.previous_rating,
    'tagIds',array(select tag_id from public.review_tags where review_id=r.id),
    'metrics',array(select jsonb_build_object('label',rating_label,'score',score)
      from public.review_ratings where review_id=r.id order by rating_key)) as body
  from visible r
)
select jsonb_build_object('ok',true,
  'tags',array(select jsonb_build_object('id',id,'label',label) from public.tags
    where category is null or category=c.category order by sort_order,label),
  'place',(to_jsonb(c)-'couple_id'-'latest'-'created_at') ||
    jsonb_build_object('photos',array(select jsonb_build_object('id',id,'path',path,'mine',actor=auth.uid())
      from duribun.photos where place=target order by added,id),
      'fromCandidate',cp.from_candidate,
      'canUndo',c.kind='visited' and not exists(select from duribun.photos where place=target)
        and not exists(select from public.reviews where couple_place_id=target),
      'commonTags',array(select t.label from visible v join public.review_tags rt on rt.review_id=v.id
        join public.tags t on t.id=rt.tag_id group by t.id having count(*)=2 order by t.label))
    || jsonb_strip_nulls(jsonb_build_object(
      'myReview',(select body from summaries where author_id=auth.uid()),
      'partnerReview',(select body from summaries where author_id<>auth.uid()),
      'average',(select round(avg(rating),1) from summaries having count(*)=2))))
from card c join public.couple_places cp on cp.id=c.id
$$;

create function duribun.browse(space uuid,args jsonb) returns jsonb language sql stable as $$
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
  'items',array(select to_jsonb(p)-'couple_id'-'created_at'-'latest' from page p),
  'regions',array(select distinct region from cards where kind=args->>'kind' order by region),
  'total',(select count(*) from filtered),
  'hasMore',(select count(*) from filtered)>20+greatest(0,(args->>'offset')::bigint),
  'counts',(select jsonb_build_object('visited',count(*) filter(where kind='visited'),
    'candidate',count(*) filter(where kind='candidate'),'legacy',count(*) filter(where kind='legacy')) from cards))
$$;

create function duribun.fail(reason text) returns jsonb language sql immutable as $$
  select jsonb_build_object('ok',false,'error',reason)
$$;

create function duribun.change_place(act text,a jsonb,space uuid,token uuid)
returns jsonb language plpgsql as $$
declare
  actor_id uuid := auth.uid();
  target uuid := (a->>'id')::uuid;
  cp public.couple_places;
  source_id uuid;
  provider_id text := nullif(btrim(a->>'providerId'),'');
  nm text := btrim(a->>'name');
  addr text := btrim(a->>'address');
  category_id public.place_category := (a->>'category')::public.place_category;
  day_value date;
  score numeric;
  tag_ids uuid[];
  rid uuid;
  path_value text := a->>'path';
  pieces int := coalesce((a->>'parts')::int,0);
  success jsonb := '{"ok":true}';
  invalid jsonb := duribun.fail('invalid');
begin
  if act='visit' or (act='register' and a->>'kind'='visited') then
    day_value := (a->>'date')::date;
    if day_value is null or a->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or day_value>(clock_timestamp() at time zone 'Asia/Seoul')::date then return invalid; end if;
  end if;
  if act='register' then
    if not coalesce(length(nm) between 1 and 80 and length(addr) between 1 and 150
      and category_id is not null and a->>'kind' in ('visited','candidate'),false) then return invalid; end if;
    insert into public.places(provider,provider_place_id,name,address,category,created_by,
      latitude,longitude,road_address,place_url,provider_category_name)
    values(case when provider_id is null then 'manual' else 'kakao' end::public.place_provider,
      provider_id,nm,addr,category_id,actor_id,(a->>'latitude')::numeric,(a->>'longitude')::numeric,
      a->>'roadAddress',a->>'providerUrl',a->>'categoryHint')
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
      elsif day_value is not null then
        return duribun.fail('existing_candidate') || jsonb_build_object('id',cp.id,'kind',cp.kind);
      end if;
    else
      insert into public.couple_places(couple_id,place_id,created_by,kind,visit_date)
        values(space,source_id,actor_id,a->>'kind',day_value) returning * into cp;
      if day_value is not null then return success || jsonb_build_object('id',cp.id,'kind',cp.kind); end if;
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
    or exists(select from duribun.photos where place=target)) then return duribun.fail('has_data'); end if;
  -- Two authors may submit from the same snapshot. A stale edit by the same
  -- author must never overwrite a newer save or resurrect a deleted review.
  if (act in ('visit','undo') and cp.revision is distinct from (a->>'version')::int)
    or (act in ('review','deleteReview') and
      (not coalesce((a->>'version')::int between 1 and cp.revision,false)
        or exists(select from duribun.review_versions v where v.place=cp.id and v.actor=actor_id
          and v.changed_at>(a->>'version')::int))) then
    return duribun.fail('conflict') || jsonb_build_object('date',cp.visit_date,'version',cp.revision);
  end if;
  if act='visit' then
    update public.couple_places set kind='visited',visit_date=day_value,
      from_candidate=cp.from_candidate or cp.kind='candidate',revision=revision+1 where id=target;
    return success || jsonb_build_object('id',target,'kind','visited');
  end if;
  if cp.kind<>'visited' then return invalid; end if;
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
    score := (a->>'rating')::numeric;
    tag_ids := array(select jsonb_array_elements_text(a->'tagIds')::uuid);
    if score is null or not (score between 0.5 and 5 and mod(score,0.5)=0)
      or length(a->>'comment')>100 or cardinality(tag_ids)>5
      or cardinality(tag_ids)<>(select count(*) from public.tags t join public.places p on p.id=cp.place_id
        where t.id=any(tag_ids) and (t.category is null or t.category=p.category)) then return invalid; end if;
    insert into public.reviews(couple_place_id,author_id,rating,one_line_review)
    values(target,actor_id,score,coalesce(a->>'comment',''))
    on conflict(couple_place_id,author_id) do update set rating=excluded.rating,
      one_line_review=excluded.one_line_review,incomplete=false,legacy=false,
      edited=reviews.edited or (not reviews.incomplete and exists(select from public.reviews
        where couple_place_id=target and author_id<>actor_id and not incomplete))
    returning id into rid;
    delete from public.review_tags where review_id=rid;
    insert into public.review_tags(review_id,tag_id) select rid,unnest(tag_ids);
  when 'deleteReview' then
    delete from public.reviews where author_id=actor_id and couple_place_id=target;
    if not found then return duribun.fail('not_found'); end if;
  when 'stagePhoto','addPhoto' then
    if path_value is distinct from 'v2/'||actor_id||'/'||token||'.webp' or pieces not between 0 and 4 then
      return invalid;
    end if;
    if (select count(*) from duribun.photos where place=target)>=10 then return duribun.fail('photo_limit'); end if;
    if act='stagePhoto' then
      if exists(select from duribun.files f where f.path=path_value and
        (f.target is distinct from cp.id or f.due<=clock_timestamp()))
        or exists(select from duribun.photos where path=path_value) then return duribun.fail('conflict'); end if;
      insert into duribun.files(path,space,target,due)
        select path_value||case when n<0 then '' else '.'||n end,cp.couple_id,cp.id,clock_timestamp()+interval '1 hour'
        from generate_series(-1,pieces-1) n on conflict do nothing;
      return success;
    end if;
    if not exists(select from storage.objects where bucket_id='review-photos' and name=path_value) then
      return duribun.fail('missing_file');
    end if;
    delete from duribun.files f where f.path=path_value and f.target=cp.id and f.space=cp.couple_id
      and f.due>clock_timestamp();
    if not found then return duribun.fail('missing_file'); end if;
    insert into duribun.photos(place,actor,path) values(target,actor_id,path_value);
  when 'deletePhoto' then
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

create function public.v2(p_action text,p_input jsonb default '{}')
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
      if exists(select from duribun.photos f join public.couple_places cp on cp.id=f.place
        where cp.couple_id=c.id and f.path=a->>'path') then return success; end if;
      return duribun.fail('not_found');
    when 'match' then
      return success || jsonb_build_object('matches',array(
        select jsonb_build_object('id',cp.id,'kind',cp.kind,'providerId',p.provider_place_id,
          'name',p.name,'address',coalesce(p.address,''))
        from public.couple_places cp join public.places p on p.id=cp.place_id
        where cp.couple_id=c.id and cp.removed_at is null and ((a->'providerIds') ? p.provider_place_id or
          (length(btrim(a->>'name'))>0 and (position(lower(btrim(a->>'name')) in lower(p.name))>0
            or position(lower(p.name) in lower(a->>'name'))>0
            or lower(p.address)=lower(a->>'address')))) order by cp.created_at desc limit 20));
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

-- Acknowledge only absent objects. All Storage deletes happen outside SQL.
create function public.v2_cleanup(p_removed text[] default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
  s uuid;
  originals uuid[];
  members uuid[];
begin
  with discarded as (
    delete from public.couple_places where removed_at<=clock_timestamp()-interval '5 minutes' returning place_id
  )
  select array_agg(place_id) into originals from discarded;
  delete from public.places p where p.id=any(originals) and p.provider='manual'
    and not exists(select from public.couple_places where place_id=p.id);
  delete from duribun.files f where f.path=any(p_removed) and due<=clock_timestamp()
    and not exists(select from storage.objects where bucket_id='review-photos' and name=f.path);
  for s in select id from public.couples where status='disconnect_pending'
    and delete_after<=clock_timestamp() order by delete_after for update skip locked
  loop
    insert into duribun.files(path,space,due)
      select f.path,s,clock_timestamp() from duribun.photos f join public.couple_places cp on f.place=cp.id
      where cp.couple_id=s and exists(select from storage.objects where bucket_id='review-photos' and name=f.path)
      on conflict do nothing;
    if exists(select from duribun.files where space=s) then continue; end if;
    originals := array(select place_id from public.couple_places where couple_id=s);
    members := array(select user_id from public.couple_members where couple_id=s);
    delete from public.friend_couple_filters where user_id=any(members);
    delete from public.couples where id=s;
    delete from public.places p where p.id=any(originals) and p.provider='manual'
      and not exists(select from public.couple_places where place_id=p.id);
    update public.places set created_by=null where id=any(originals) and created_by=any(members);
  end loop;
  return jsonb_build_object('paths',array(select path from duribun.files where due<=clock_timestamp()
    order by due,path limit 100),'overdue',(select count(*) from public.couples
      where status='disconnect_pending' and delete_after<clock_timestamp()-interval '24 hours'));
end $$;
revoke all on function public.v2_cleanup(text[]) from public,anon,authenticated;
grant execute on function public.v2_cleanup(text[]) to service_role;
