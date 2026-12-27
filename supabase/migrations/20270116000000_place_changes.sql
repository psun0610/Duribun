-- Opt in to one ordered ID list and up to 20 current cards. public.v2 still
-- authenticates, checks the active couple and holds the lock for the whole read.
do $guard$
declare
  original text := pg_get_functiondef('duribun.browse(uuid,jsonb)'::regprocedure);
begin
  if position('changedIds' in original)>0 or
     position('from duribun.cards where couple_id=space' in original)=0 or
     position('then 250 else 20 end' in original)=0 or
     position('r.author_id=auth.uid() or p."partnerRated"' in original)=0 then
    raise exception 'Unexpected journal snapshot definition';
  end if;
end
$guard$;

create or replace function duribun.browse(space uuid,args jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  changed jsonb := args->'changedIds';
  page_size integer := case when args->'snapshot'='true'::jsonb then 250 else 20 end;
  page_offset integer := greatest(0,(args->>'offset')::int);
begin
  if changed is not null then
    if page_size<>250 or page_offset<>0 or coalesce(args->>'filter','all')<>'all'
       or coalesce(args->>'region','')<>'' or coalesce(args->>'category','')<>''
       or coalesce(args->>'kind','') not in ('visited','candidate','legacy')
       or jsonb_typeof(changed)<>'array' then
      return duribun.fail('invalid');
    end if;
    if jsonb_array_length(changed) not between 1 and 20 or exists(
      select from jsonb_array_elements_text(changed) t(value)
      where value is null or value !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
    ) then return duribun.fail('invalid'); end if;
  end if;

  return (
    with cards as materialized (select * from duribun.cards where couple_id=space),
    filtered as (
      select * from cards where kind=args->>'kind'
        and (changed is null or kind<>'candidate' or mine or partner)
        and (coalesce(args->>'region','')='' or region=args->>'region')
        and (coalesce(args->>'category','')='' or category::text=args->>'category')
        and case coalesce(args->>'filter','all')
          when 'all' then true when 'mine' then mine and not partner when 'partner' then partner and not mine
          when 'both' then mine and partner when 'unrated' then not "myRated" else false end
    ), page as materialized (
      select * from filtered where changed is null or changed ? id::text
      order by date desc nulls last,(mine and partner) desc,latest desc nulls last,
        created_at desc,id limit page_size offset page_offset
    )
    select jsonb_build_object('ok',true,
      'items',array(select (to_jsonb(p)-'couple_id'-'created_at'-'latest') ||
        case when p.category is null then '{"autoCategory":true}'::jsonb else '{}'::jsonb end ||
        case when p.kind in ('visited','candidate') then jsonb_build_object('recordedAt',
          greatest(p.created_at,
            case when p."myRated" then (
              select max(r.created_at) from public.reviews r
              where r.couple_place_id=p.id and not r.incomplete
                and (r.author_id=auth.uid() or p."partnerRated")
            ) end))
        else '{}'::jsonb end from page p),
      'regions',array(select distinct region from cards where kind=args->>'kind' order by region),
      'total',(select count(*) from filtered),
      'hasMore',changed is null and (select count(*) from filtered)>page_size+page_offset::bigint,
      'counts',(select jsonb_build_object('visited',count(*) filter(where kind='visited'),
        'candidate',count(*) filter(where kind='candidate'),'legacy',count(*) filter(where kind='legacy')) from cards))
    -- Both arrays describe exactly the same sorted rows. An unexpected revision
    -- outside the requested set means the reader missed a change and must reload.
    || case when changed is null then '{}'::jsonb else (
      select jsonb_build_object('order',coalesce(jsonb_agg(id),'[]'::jsonb),
        'versions',coalesce(jsonb_agg(version),'[]'::jsonb))
      from (
        select id,version from filtered order by date desc nulls last,(mine and partner) desc,
          latest desc nulls last,created_at desc,id
      ) ordered
    ) end
  );
end
$$;
-- Roll back by restoring the browse definition from 20270106000000_list_recorded_at.sql
-- then applying 20270115000000_place_snapshot.sql in the same transaction.
-- Older browsers, and new readers receiving a page without "order", use full snapshots.
