-- A visit owns its reviews and photos. venueId groups visits without renaming
-- an old record, copying provider data or widening access to any visit.
-- Apply transactionally. Once a venue has multiple visits, do not restore
-- the old unique(couple_id,place_id) constraint or delete the newer visits.
alter table public.couple_places
  drop constraint couple_places_couple_id_place_id_key,
  drop constraint authored_place_valid,
  add constraint authored_place_valid check (
    ((user_place_name is null and user_region_code is null and category_deferred is null)
      or (user_place_name is not null and user_region_code is not null
        and length(user_place_name) between 1 and 80 and user_place_name !~ '^[[:space:]]|[[:space:]]$'
        and user_region_code in ('서울','부산','대구','인천','광주','대전','울산','세종','경기',
        '강원','충북','충남','전북','전남','경북','경남','제주')))
    and (visit_time is null or (kind='visited' and visit_time < time '24:00' and extract(second from visit_time)=0)));

create unique index journal_single_pick on public.couple_places(couple_id,place_id)
  where kind<>'visited';
create unique index journal_visit_day on public.couple_places(couple_id,place_id,visit_date)
  nulls not distinct where kind='visited' and removed_at is null;

alter table public.reviews
  add column recommendation text check (recommendation in ('yes','neutral','no')),
  add column recommendation_reason text,
  add column share_comment boolean not null default false;

-- List previews use the same filtered relation as the authenticated photo
-- reader. Never include the other person's photo consent in a list payload.
create function duribun.visit_photos(target uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',f.id,'mine',f.actor=auth.uid(),'path',f.path,'cover',f.is_cover,'capturedOn',f.captured_on)
    order by f.is_cover desc,f.display_slot nulls last,f.added desc,f.id desc),'[]'::jsonb)
  from duribun.ordered_photos f where f.place=target
$$;
revoke all on function duribun.visit_photos(uuid) from public,anon,authenticated,service_role;

-- Inject only page-projected photos into browse(), not its count or delta
-- scan. History returns own previews and visible thumbnails, not raw reviews.
do $projections$
declare
  listing text:=pg_get_functiondef('duribun.browse(uuid,jsonb)'::regprocedure);
  details text:=pg_get_functiondef('duribun.details(uuid)'::regprocedure);
begin
  listing:=replace(listing,$old$(to_jsonb(p)-'couple_id'-'created_at'-'latest') ||$old$,
    $new$(to_jsonb(p)-'couple_id'-'created_at'-'latest') ||
        jsonb_build_object('venueId',(select place_id from public.couple_places where id=p.id),
          'photos',duribun.visit_photos(p.id)) ||$new$);
  details:=replace(details,$old$'comment',r.one_line_review,$old$,
    $new$'comment',r.one_line_review,'recommendation',r.recommendation,'reason',r.recommendation_reason,
      'shareComment',case when r.author_id=auth.uid() then r.share_comment end,$new$);
  details:=replace(details,$old$'fromCandidate',cp.from_candidate,$old$,
    $new$'venueId',cp.place_id,
      'visits',array(select jsonb_build_object('id',v.id,'date',v.date,'visitTime',v."visitTime",
        'thumbnail',v.thumbnail,'memo',v.memo,'preview',v.preview,'average',v.average,'myRating',v."myRating")
        from public.couple_places related join duribun.cards v on v.id=related.id
        where related.couple_id=cp.couple_id and related.place_id=cp.place_id and v.kind='visited'
        order by v.date desc nulls last,v.created_at desc,v.id),
      'fromCandidate',cp.from_candidate,$new$);
  if position('duribun.visit_photos' in listing)=0 or position('related.place_id' in details)=0
    or position('r.share_comment' in details)=0 then raise exception 'Unexpected journal projection'; end if;
  execute listing;
  execute details;
end $projections$;

-- Revisit a known venue without doing another provider search. Authentication,
-- the couple lock, request replay and XP stay in public.v2('register').
create function duribun.repeat_visit(a jsonb, space uuid)
returns jsonb language plpgsql set search_path='' as $$
declare
  original public.couple_places;
  target uuid;
  visit_day date;
  note text:=coalesce(btrim(a->>'memo'),'');
  invalid jsonb:=duribun.fail('invalid');
begin
  if a-array['requestId','kind','revisitId','version','date','visitTime','memo'] <> '{}'::jsonb
    or a->>'kind' is distinct from 'visited' or not (a?'date')
    or (a?'memo' and (jsonb_typeof(a->'memo')<>'string' or length(note)>200))
    or (a?'visitTime' and (jsonb_typeof(a->'visitTime')<>'string'
      or a->>'visitTime' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')) then return invalid; end if;
  if a->'date'<>'null'::jsonb then
    if a->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return invalid; end if;
    visit_day:=(a->>'date')::date;
    if visit_day>(clock_timestamp() at time zone 'Asia/Seoul')::date then return invalid; end if;
  end if;
  select * into original from public.couple_places
    where id=(a->>'revisitId')::uuid and couple_id=space and removed_at is null and kind='visited';
  if not found then return duribun.fail('not_found'); end if;
  if original.revision is distinct from (a->>'version')::int then return duribun.fail('conflict'); end if;
  select id into target from public.couple_places where couple_id=space and place_id=original.place_id
    and removed_at is null and kind='visited' and visit_date is not distinct from visit_day;
  if found then return duribun.fail('same_day')||jsonb_build_object('id',target,'kind','visited'); end if;
  insert into public.couple_places(couple_id,place_id,created_by,kind,visit_date,visit_time,memo,
    user_place_name,user_region_code,journal_name,journal_address,journal_category,live_query,
    pending_category,category_deferred,pin_lat,pin_lng)
  values(space,original.place_id,auth.uid(),'visited',visit_day,
    case when visit_day is not null then (a->>'visitTime')::time end,note,
    original.user_place_name,original.user_region_code,original.journal_name,original.journal_address,
    original.journal_category,original.live_query,original.pending_category,original.category_deferred,
    original.pin_lat,original.pin_lng)
  returning id into target;
  return jsonb_build_object('ok',true,'id',target,'kind','visited');
end $$;
revoke all on function duribun.repeat_visit(jsonb,uuid) from public,anon,authenticated,service_role;

-- Upgrade the existing private writers in place. Keep every authorization,
-- revision and receipt guard from the deployed RPC and old-client payloads.
do $writers$
declare
  dispatch text:=pg_get_functiondef('duribun.change_place(text,jsonb,uuid,uuid)'::regprocedure);
  rubric text:=pg_get_functiondef('duribun.write_first_rubric(jsonb,uuid,uuid)'::regprocedure);
  writer text:=pg_get_functiondef('duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure);
begin
  dispatch:=replace(dispatch,$old$  if a ?| array['userPlaceName','userRegionCode','visitTime'] then$old$,
    $new$  if a?'revisitId' then
    if act<>'register' then return duribun.fail('invalid'); end if;
    return duribun.repeat_visit(a,space);
  end if;
  if act='review' then
    if (a?'reviewMode' and not coalesce(a->>'reviewMode' in ('simple','detailed'),false))
      or (a?'recommendation' and a->'recommendation'<>'null'::jsonb
        and a->>'recommendation' not in ('yes','neutral','no'))
      or (a->>'reason' is not null and not coalesce(case a->>'recommendation'
        when 'yes' then a->>'reason' in ('기념일에 좋아요','평일에 추천','대중교통 추천')
        when 'neutral' then a->>'reason' in ('평일에 추천','예약하면 좋아요','대중교통 추천')
        when 'no' then a->>'reason' in ('대기가 길어요','주차가 어려워요','대화하기 어려워요')
        else false end,false))
      or (a?'shareComment' and jsonb_typeof(a->'shareComment')<>'boolean') then return duribun.fail('invalid'); end if;
  end if;
  if act in ('visit','updatePlace') and a?'visitTime' then
    if (a->'visitTime'<>'null'::jsonb and (jsonb_typeof(a->'visitTime')<>'string'
       or a->>'visitTime' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')) or not (a?'date') then return duribun.fail('invalid'); end if;
  end if;
  if a ?| array['userPlaceName','userRegionCode'] or (a?'visitTime' and act not in ('visit','updatePlace')) then$new$);

  -- A simple score has no invented per-category ratings. The first writer
  -- still establishes the venue category explicitly, within the same rollback.
  rubric:=replace(rubric,'rubric := duribun.metric_category(a->''metrics'');',
    $new$rubric := case when a->>'reviewMode'='simple'
        then (a->>'reviewCategory')::public.place_category
        else duribun.metric_category(a->'metrics') end;$new$);
  writer:=replace(writer,$old$  if act='updatePlace' then$old$,
    $new$  if act='visit' and cp.kind='visited' then return duribun.fail('visited'); end if;
  if act in ('updatePlace','visit') and a?'date' and exists (
    select from public.couple_places x where x.couple_id=space and x.place_id=cp.place_id
      and x.kind='visited' and x.removed_at is null and x.id<>cp.id and x.visit_date is not distinct from day_value
  ) then return duribun.fail('same_day'); end if;
  if act='updatePlace' then$new$);
  writer:=replace(writer,'visit_date=case when a?''date'' then day_value else visit_date end,',
    $new$visit_date=case when a?'date' then day_value else visit_date end,
      visit_time=case when a?'date' and day_value is null then null
        when a?'visitTime' then (a->>'visitTime')::time else visit_time end,$new$);
  writer:=replace(writer,'set kind=''visited'',visit_date=day_value,',
    $new$set kind='visited',visit_date=day_value,
      visit_time=case when day_value is not null then (a->>'visitTime')::time end,$new$);
  writer:=replace(writer,'set kind=''candidate'',visit_date=null,from_candidate=false,',
    $new$set kind='candidate',visit_date=null,visit_time=null,from_candidate=false,$new$);

  writer:=replace(writer,'or length(body) not between 1 and 300',
    $new$or length(body)>300 or (not (a?'reviewMode') and length(body)=0)$new$);
  writer:=replace(writer,'if cardinality(tag_ids)<1 or',
    $new$if (not (a?'reviewMode') and cardinality(tag_ids)<1)
      or (a?'reviewMode' and cardinality(tag_ids)>5) or$new$);
  writer:=replace(writer,$old$    select count(distinct opt.key),round(avg((m->>'score')::numeric),1)$old$,
    $new$    if a->>'reviewMode'='simple' then
      if a->'metrics'<>'[]'::jsonb or jsonb_typeof(a->'rating') is distinct from 'number'
        or a->>'reviewCategory' is distinct from category_id::text or category_id is null then return invalid; end if;
      score:=(a->>'rating')::numeric;
      if score not between 0.5 and 5 or mod(score,0.5)<>0 then return invalid; end if;
    else
    select count(distinct opt.key),round(avg((m->>'score')::numeric),1)$new$);
  writer:=replace(writer,'or metric_count<>(select count(*) from duribun.rating_options(category_id)) then return invalid; end if;',
    $new$or metric_count<>(select count(*) from duribun.rating_options(category_id)) then return invalid; end if;
    end if;$new$);
  writer:=replace(writer,$old$one_line_review,previous_metrics)
    values(target,actor_id,score,body,'[]')$old$,
    $new$one_line_review,previous_metrics,recommendation,recommendation_reason,share_comment)
    values(target,actor_id,score,body,'[]',a->>'recommendation',a->>'reason',body<>'' and coalesce((a->>'shareComment')::boolean,false))$new$);
  writer:=replace(writer,'rating=excluded.rating,one_line_review=excluded.one_line_review,incomplete=false,legacy=false,',
    $new$rating=excluded.rating,one_line_review=excluded.one_line_review,incomplete=false,legacy=false,
      recommendation=case when a?'recommendation' then excluded.recommendation else reviews.recommendation end,
      recommendation_reason=case when a?'recommendation' then excluded.recommendation_reason else reviews.recommendation_reason end,
      share_comment=excluded.share_comment,$new$);

  if position('duribun.repeat_visit' in dispatch)=0 or position('same_day' in writer)=0
    or position('share_comment=excluded' in writer)=0 or position('previous_metrics,recommendation' in writer)=0
    or position('visit_time=case' in writer)=0 or position('score:=' in writer)=0
    or position('reviewCategory' in rubric)=0 then raise exception 'Unexpected place writer'; end if;
  execute dispatch;
  execute rubric;
  execute writer;
end $writers$;

-- A previously recorded branch may have many visits. Resolve one matching
-- visit per venue before LIMIT so a busy venue cannot hide another branch.
-- Include its revision to avoid an extra live provider lookup at submission.
do $matches$
declare
  rpc text:=pg_get_functiondef('public.v2(text,jsonb)'::regprocedure);
  old_match text:=$old$        select jsonb_build_object('id',p.id,'kind',p.kind,'providerId',p.provider_place_id,
          'name',p.name,'address',coalesce(p.address,''))
        from duribun.entries p
        where p.couple_id=c.id and ((a->'providerIds') ? p.provider_place_id or
          (length(btrim(a->>'name'))>0 and (position(lower(btrim(a->>'name')) in lower(p.name))>0
            or position(lower(p.name) in lower(a->>'name'))>0
            or lower(p.address)=lower(a->>'address')))) order by p.created_at desc limit 20$old$;
begin
  if cardinality(string_to_array(rpc,old_match))<>2 then raise exception 'Unexpected match reader'; end if;
  execute replace(rpc,old_match,$new$        select jsonb_build_object('id',matched.id,'kind',matched.kind,'providerId',matched.provider_place_id,
          'name',matched.name,'address',coalesce(matched.address,''),'version',matched.revision)
        from (
          select distinct on (row_cp.place_id) p.id,p.kind,p.provider_place_id,p.name,p.address,p.created_at,row_cp.revision
          from duribun.entries p join public.couple_places row_cp on row_cp.id=p.id
          where p.couple_id=c.id and ((a->'providerIds') ? p.provider_place_id or
            (length(btrim(a->>'name'))>0 and (position(lower(btrim(a->>'name')) in lower(p.name))>0
              or position(lower(p.name) in lower(a->>'name'))>0
              or lower(p.address)=lower(a->>'address'))))
          order by row_cp.place_id,(p.kind='visited') desc,p.created_at desc,p.id
        ) matched order by matched.created_at desc,matched.id limit 20$new$);
end $matches$;

-- Photo settings have an explicit save boundary independent of rating.
-- Keep public.v2's membership check, lock, replay and change notices. Reuse
-- the per-photo owner and visit checks, then apply only the changed ids.
do $photo_change$
declare
  writer text:=pg_get_functiondef('duribun.change_place(text,jsonb,uuid,uuid)'::regprocedure);
  guard text:=$old$if act<>'review' or jsonb_typeof(a->'photoConsents')<>'object' then$old$;
  before_review text:=$old$  if act in ('review','deleteReview') and not (a?'liveQuery') then$old$;
begin
  if cardinality(string_to_array(writer,guard))<>2 or cardinality(string_to_array(writer,before_review))<>2
    or position('f.actor=auth.uid() and f.id::text=x.key' in writer)=0 then raise exception 'Unexpected consent writer'; end if;
  writer:=replace(writer,guard,$new$if act not in ('review','updatePlace') or jsonb_typeof(a->'photoConsents')<>'object' then$new$);
  execute replace(writer,before_review,$new$  if act='updatePlace' and a?'photoConsents' then
    if a-array['id','requestId','version','photoId','photoConsents'] <> '{}'::jsonb
      or jsonb_typeof(a->'version') is distinct from 'number' or a->>'version' !~ '^[1-9][0-9]*$'
      or (a->'photoConsents'='{}'::jsonb and not (a?'photoId')) then return duribun.fail('invalid'); end if;
    select cp.id into existing_id from public.couple_places cp
      where cp.id=(a->>'id')::uuid and cp.couple_id=space and cp.kind='visited' and cp.removed_at is null;
    if not found then return duribun.fail('not_found'); end if;
    if a?'photoId' then
      result:=duribun.set_cover(a-'photoConsents',space);
      if result->>'ok' is distinct from 'true' then return result; end if;
    else
      update public.couple_places set revision=revision+1
        where id=existing_id and revision=(a->>'version')::integer;
      if not found then return duribun.fail('conflict'); end if;
    end if;
    update duribun.photos f set share_included=(x.value)::boolean
      from jsonb_each(a->'photoConsents') x
      where f.place=existing_id and f.actor=auth.uid() and f.id::text=x.key;
    if found then
      -- A stale review form must not restore a withdrawn consent.
      insert into duribun.review_versions(place,actor,changed_at)
        values(existing_id,auth.uid(),(a->>'version')::integer+1)
        on conflict(place,actor) do update set changed_at=excluded.changed_at;
    end if;
    return jsonb_build_object('ok',true,'id',existing_id,'kind','visited');
  end if;
$new$ || before_review);
end $photo_change$;
