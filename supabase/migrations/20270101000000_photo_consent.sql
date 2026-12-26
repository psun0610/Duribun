-- A private preference only. Never infer consent from 'place' or change
-- visibility, storage permissions, public summaries or broadcast contents.
alter table duribun.photos add column share_included boolean not null default false;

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
    jsonb_build_object('photos',array(select
        jsonb_build_object('id',f.id,'path',f.path,'mine',f.actor=auth.uid(),'category',f.category) ||
        case when f.actor=auth.uid() then jsonb_build_object('shareIncluded',own.share_included)
          else '{}'::jsonb end
        from duribun.visible_photos f
        left join duribun.photos own on own.id=f.id and own.actor=auth.uid()
        where f.place=target order by f.added,f.id),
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
  query_text text;
  provider_id text;
  existing_id uuid;
  result jsonb;
begin
  if a?'autoCategory' and (act<>'register' or a->'autoCategory' is distinct from 'true'::jsonb
      or a?'category' or not (a?'liveQuery') or a->>'providerId' is null) then
    return duribun.fail('invalid');
  end if;
  if a?'photoConsents' then
    if act<>'review' or jsonb_typeof(a->'photoConsents')<>'object' then
      return duribun.fail('invalid');
    end if;
    if exists (
      select from jsonb_each(a->'photoConsents') x
      where jsonb_typeof(x.value)<>'boolean' or not exists (
        select from duribun.photos f join public.couple_places cp on cp.id=f.place
        where cp.id=(a->>'id')::uuid and cp.couple_id=space and cp.removed_at is null
          and cp.kind='visited' and f.actor=auth.uid() and f.id::text=x.key
      )
    ) then return duribun.fail('invalid'); end if;
  end if;
  -- public.v2 holds the couple lock and handles request replays. The normal
  -- review writer checks the author's revision, photo count and rubric first.
  if act in ('review','deleteReview') and not (a?'liveQuery') then
    if act='review' then
      result := duribun.write_first_rubric(a,space,token);
    else
      result := duribun.change_place_core(act,a,space,token);
    end if;
    if result->>'ok'='true' then
      if act='deleteReview' then
        -- Kept photos must not inherit consent when the review is recreated.
        update duribun.photos set share_included=false
          where place=(a->>'id')::uuid and actor=auth.uid() and share_included;
      elsif a?'photoConsents' then
        update duribun.photos f set share_included=(x.value)::boolean
          from jsonb_each(a->'photoConsents') x
          where f.place=(a->>'id')::uuid and f.actor=auth.uid() and f.id::text=x.key;
      end if;
    end if;
    return result;
  end if;
  if not (a ? 'liveQuery') then
    result := duribun.change_place_core(act,a,space,token);
    if act='addPhoto' and result->>'ok'='true' then
      -- Path is unique. Replay returns the same receipt, even for chunked uploads.
      result := result || jsonb_build_object('photoId',(
        select f.id from duribun.photos f where f.actor=auth.uid()
          and f.place=(a->>'id')::uuid and f.path=a->>'path'
      ));
    end if;
    return result;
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

revoke all on function duribun.details(uuid),
  duribun.change_place(text,jsonb,uuid,uuid) from public,anon,authenticated,service_role;
