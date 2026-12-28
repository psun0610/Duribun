-- A bookmark points to a still visible review, never a copy of the text.
create table duribun.review_folds (
    space uuid not null, actor uuid not null,
    review_id uuid not null references public.reviews(id) on delete cascade,
    folded_at timestamptz not null default now(),
    primary key(space,actor,review_id),
    foreign key (space,actor) references public.couple_members(couple_id,user_id) on delete cascade
);
create table duribun.memory_seen (
    space uuid not null, actor uuid not null, story text not null, seen_on date not null,
    primary key(space,actor,story), unique(space,actor,seen_on),
    foreign key (space,actor) references public.couple_members(couple_id,user_id) on delete cascade
);
alter table duribun.review_folds enable row level security;
alter table duribun.memory_seen enable row level security;
revoke all on duribun.review_folds,duribun.memory_seen from public,anon,authenticated,service_role;

create function public.pair_memory(p_space uuid,p_op text,p_target uuid default null,p_key text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); peer uuid; partner_review uuid; folded boolean;
  history jsonb; perfect jsonb; fingerprint text; insight jsonb; higher_taste int; higher_mood int;
  today date:=(clock_timestamp() at time zone 'Asia/Seoul')::date;
begin
  select other.user_id into peer from public.couples c
    join public.couple_members me on me.couple_id=c.id and me.user_id=u
    join public.couple_members other on other.couple_id=c.id and other.user_id<>u
    where c.id=p_space and c.status='active' for update of c;
  if not found then return null; end if;
  if p_op in ('fold','unfold','status') then
    select b.id into partner_review from public.couple_places p
      join public.reviews a on a.couple_place_id=p.id and a.author_id=u and not a.incomplete
      join public.reviews b on b.couple_place_id=p.id and b.author_id=peer and not b.incomplete
      where p.couple_id=p_space and p.id=p_target and p.kind='visited' and p.removed_at is null;
    if not found then return null; end if;
    if p_op='fold' then
      insert into duribun.review_folds(space,actor,review_id) values(p_space,u,partner_review) on conflict do nothing;
    elsif p_op='unfold' then
      delete from duribun.review_folds where space=p_space and actor=u and review_id=partner_review;
    end if;
    return jsonb_build_object('folded',exists(select 1 from duribun.review_folds where space=p_space and actor=u and review_id=partner_review));
  end if;
  if p_op not in ('peek','offer','open') then return null; end if;
  -- Only ids and the two comparable scores leave the database. The original
  -- text and photos are retrieved via the regular authorized detail request.
  with visible as materialized (
    select p.id,p.visit_date,d.category,a.rating mine,b.rating theirs,b.id other_id,
      (select max(r.score) from public.review_ratings r where r.review_id=b.id and r.rating_key='taste' and r.rating_label='맛') taste,
      (select max(r.score) from public.review_ratings r where r.review_id=b.id and r.rating_key='mood' and r.rating_label='분위기') mood,
      not exists(select 1 from public.review_ratings r where r.review_id in (a.id,b.id) and r.score<>5) full_marks
    from public.couple_places p join duribun.entries d on d.id=p.id
    join public.reviews a on a.couple_place_id=p.id and a.author_id=u and not a.incomplete
    join public.reviews b on b.couple_place_id=p.id and b.author_id=peer and not b.incomplete
    where p.couple_id=p_space and p.removed_at is null and p.kind='visited'
  ), sample as (
    select id,taste,mood from visible where category='restaurant' and visit_date is not null
      and taste is not null and mood is not null order by visit_date desc,id limit 5
  )
  select (select coalesce(jsonb_agg(v.id order by f.folded_at desc),'[]') from visible v
          join duribun.review_folds f on f.review_id=v.other_id and f.actor=u and f.space=p_space),
         (select jsonb_build_object('type','perfect','id',v.id) from visible v
          where mine=5 and theirs=5 and full_marks and (p_target is null or v.id=p_target)
          order by visit_date desc nulls last,id limit 1),
         (select case when count(*)=5 then jsonb_agg(to_jsonb(sample)) end from sample),
         (select count(*) from sample where taste>mood), (select count(*) from sample where mood>taste)
    into history,perfect,insight,higher_taste,higher_mood;
  if p_op='peek' then return jsonb_build_object('folds',history); end if;
  if perfect is not null and (p_target is not null or not exists(
      select 1 from duribun.memory_seen where space=p_space and actor=u and story=md5(perfect::text))) then
    insight:=perfect;
  elsif p_target is null and insight is not null and greatest(higher_taste,higher_mood)>=4 then
    insight:=jsonb_build_object('type',case when higher_taste>higher_mood then 'taste' else 'mood' end,
      'count',greatest(higher_taste,higher_mood),'evidence',insight);
  else return jsonb_build_object('folds',history); end if;
  fingerprint:=md5(insight::text);
  if p_op='offer' then
    insert into duribun.memory_seen values(p_space,u,fingerprint,today) on conflict do nothing;
    if not found then return jsonb_build_object('folds',history); end if;
  elsif p_key is distinct from fingerprint or not exists(
    select 1 from duribun.memory_seen where space=p_space and actor=u and story=fingerprint and seen_on=today)
  then return jsonb_build_object('folds',history); end if;
  return jsonb_build_object('folds',history,'story',insight||jsonb_build_object('key',fingerprint));
end $$;
revoke all on function public.pair_memory(uuid,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.pair_memory(uuid,text,uuid,text) to authenticated;
