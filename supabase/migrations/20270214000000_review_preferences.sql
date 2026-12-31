-- Private optional profile fields. No backfill, no direct API access.
create table duribun.review_preferences (
  actor uuid primary key references public.profiles(id) on delete cascade,
  gender text check (gender in ('female','male')),
  tint text check (tint in ('pink','blue','mint','lilac'))
);
alter table duribun.review_preferences enable row level security;
revoke all on duribun.review_preferences from public,anon,authenticated,service_role;

-- A manual choice wins over an automatic one. Break remaining ties in
-- stable member order, including for two profiles with no preference.
create function duribun.review_style(space_id uuid) returns jsonb
language sql stable set search_path='' as $$
  with members as (
    select m.user_id, r.gender, r.tint,
      coalesce(r.tint,case r.gender when 'female' then 'pink' when 'male' then 'blue' else 'mint' end) preferred
    from public.couple_members m left join duribun.review_preferences r on r.actor=m.user_id
    where m.couple_id=space_id
  ), assigned as (
    select *, row_number() over(partition by preferred order by (tint is null),user_id) as priority from members
  ), colors as (
    select *, case when priority=1 then preferred when preferred='lilac' then 'mint' else 'lilac' end as color
    from assigned
  )
  select jsonb_build_object('gender',me.gender,'tint',me.tint,'self',me.color,'partner',other.color)
  from colors me join colors other on other.user_id<>me.user_id
  where me.user_id=auth.uid()
$$;
revoke all on function duribun.review_style(uuid) from public,anon,authenticated,service_role;

-- Preserve the original four-argument entry point for older clients.
do $migration$
declare
  setup text:=pg_get_functiondef('public.complete_pair_profile(text,text,text,date)'::regprocedure);
  state_body text:=pg_get_functiondef('duribun.pair_state(uuid)'::regprocedure);
  journal text:=pg_get_functiondef('public.v2(text,jsonb)'::regprocedure);
  marker text:='update public.profiles set display_name=btrim(a->>''displayName''),';
begin
  if strpos(setup,'p_birth date)')=0 or strpos(setup,'if found then insert into duribun.birthdays')=0
    or strpos(state_body,'''birthDays'',')=0 or strpos(journal,marker)=0 then
    raise exception 'unexpected profile function definition';
  end if;
  execute replace(replace(setup,'p_birth date)','p_birth date, p_gender text)'),
    'if found then insert into duribun.birthdays',$setup$
    if found then
      if p_gender is not null then
        insert into duribun.review_preferences(actor,gender) values(u,p_gender);
      end if;
      insert into duribun.birthdays$setup$);
  execute replace(state_body,'''birthDays'',','''reviewStyle'',duribun.review_style(space_id),''birthDays'',');
  -- Inside the existing authorization, locking and receipt checks.
  execute replace(journal,marker,$edit$
    if a ? 'reviewPreferences' then
      if jsonb_typeof(a->'reviewPreferences') is distinct from 'object'
        or not ((a->'reviewPreferences') ?& array['gender','tint'])
        or (a->'reviewPreferences') - array['gender','tint'] <> '{}'::jsonb
        or (a#>>'{reviewPreferences,gender}') not in ('female','male')
        or (a#>>'{reviewPreferences,tint}') not in ('pink','blue','mint','lilac')
      then return invalid; end if;
      insert into duribun.review_preferences(actor,gender,tint)
        values(u,a#>>'{reviewPreferences,gender}',a#>>'{reviewPreferences,tint}')
        on conflict(actor) do update set gender=excluded.gender,tint=excluded.tint;
    end if;
    $edit$||marker);
end $migration$;
revoke all on function public.complete_pair_profile(text,text,text,date,text) from public,anon,authenticated,service_role;
grant execute on function public.complete_pair_profile(text,text,text,date,text) to authenticated;
-- Verify with select to_regprocedure('duribun.review_style(uuid)'),
-- has_table_privilege('authenticated','duribun.review_preferences','select') (false).
-- Roll back the client first. Old clients omit reviewPreferences and use
-- the original four-argument setup function. Retain private rows for recovery.
