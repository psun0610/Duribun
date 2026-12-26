-- Keep the existing filters and pagination. Compute map recency for the
-- returned page only, independently of visit dates, picks and later edits.
create or replace function duribun.browse(space uuid,args jsonb) returns jsonb language sql stable as $$
with cards as materialized (select * from duribun.cards where couple_id=space),
filtered as (
  select * from cards where kind=args->>'kind'
    and (coalesce(args->>'region','')='' or region=args->>'region')
    and (coalesce(args->>'category','')='' or category::text=args->>'category')
    and case coalesce(args->>'filter','all')
      when 'all' then true when 'mine' then mine and not partner when 'partner' then partner and not mine
      when 'both' then mine and partner when 'unrated' then not "myRated" else false end
), page as materialized (
  select * from filtered order by date desc nulls last,(mine and partner) desc,latest desc nulls last,
    created_at desc,id limit 20 offset greatest(0,(args->>'offset')::int)
)
select jsonb_build_object('ok',true,
  'items',array(select (to_jsonb(p)-'couple_id'-'created_at'-'latest') ||
    case when p.category is null then '{"autoCategory":true}'::jsonb else '{}'::jsonb end ||
    case when p.kind in ('visited','candidate') then jsonb_build_object('recordedAt',
      greatest(p.created_at,
        -- A partner's review time stays hidden until both reviews are complete.
        case when p."myRated" then (
          select max(r.created_at) from public.reviews r
          where r.couple_place_id=p.id and not r.incomplete
            and (r.author_id=auth.uid() or p."partnerRated")
        ) end))
    else '{}'::jsonb end from page p),
  'regions',array(select distinct region from cards where kind=args->>'kind' order by region),
  'total',(select count(*) from filtered),
  'hasMore',(select count(*) from filtered)>20+greatest(0,(args->>'offset')::bigint),
  'counts',(select jsonb_build_object('visited',count(*) filter(where kind='visited'),
    'candidate',count(*) filter(where kind='candidate'),'legacy',count(*) filter(where kind='legacy')) from cards))
$$;
