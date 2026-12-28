-- Personal identity is present as soon as the second member joins.
-- A seeded pet stays editable and does not skip first-time selection.
do $identity$
declare
  reader text:=pg_get_functiondef('duribun.growth_state(uuid,timestamptz)'::regprocedure);
  writer text:=pg_get_functiondef('duribun.change_growth(uuid,text,jsonb,timestamptz)'::regprocedure);
begin
  if position('o.species is not null or s.species is not null' in reader)=0
     or position('coalesce(o.species,s.species,' in reader)=0
     or position('coalesce(o.pet_name,s.pet_name,' in reader)=0
     or position('set species=coalesce(excluded.species,p.species)' in writer)=0 then
    raise exception 'Unexpected pet identity contract';
  end if;
  set local lock_timeout='4s';
  lock table public.couples in exclusive mode;
  lock table public.couple_members in share row exclusive mode;
  alter table duribun.pet_owners add column starter boolean not null default false;
  execute replace(replace(replace(reader,
    'o.species is not null or s.species is not null',
    '(o.species is not null and not o.starter) or s.species is not null'),
    'coalesce(o.species,s.species,','coalesce(case when o.starter then s.species end,o.species,s.species,'),
    'coalesce(o.pet_name,s.pet_name,','coalesce(case when o.starter then s.pet_name end,o.pet_name,s.pet_name,');
  execute replace(writer,'set species=coalesce(excluded.species,p.species)',
    'set starter=p.starter and excluded.species is null,species=coalesce(excluded.species,p.species)');
end $identity$;

create function duribun.seed_pair_pets(target uuid)
returns void language sql set search_path='' as $$
  insert into duribun.pet_owners as existing (space,actor,species,pet_name,starter)
  select m.couple_id,m.user_id,coalesce(s.species,'hamster'),
      coalesce(nullif(btrim(s.pet_name),''),nullif(left(btrim(regexp_replace(p.display_name,'[[:cntrl:]]','','g')),10),''),'두리'),
      s.species is null
    from public.couple_members m
    join public.couple_members peer on peer.couple_id=m.couple_id and peer.user_id<>m.user_id
    join public.profiles p on p.id=peer.user_id
    left join duribun.pair_settings s on s.space=m.couple_id and s.accepted
    where target is null or m.couple_id=target
  on conflict(space,actor) do update
    set species=excluded.species,pet_name=excluded.pet_name,starter=excluded.starter
    where existing.species is null and existing.pet_name is null
$$;
revoke all on function duribun.seed_pair_pets(uuid) from public,anon,authenticated,service_role;
create function duribun.seed_joined_pets()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.couple_id is not null then perform duribun.seed_pair_pets(new.couple_id); end if;
  return new;
end $$;
revoke all on function duribun.seed_joined_pets() from public,anon,authenticated,service_role;
create trigger seed_joined_pets after insert on public.couple_members
  for each row execute function duribun.seed_joined_pets();
select duribun.seed_pair_pets(null);
do $verify$
begin
  if exists(select from public.couple_members m
    join public.couple_members peer on peer.couple_id=m.couple_id and peer.user_id<>m.user_id
    left join duribun.pet_owners o on o.space=m.couple_id and o.actor=m.user_id
    where o.species is null or nullif(btrim(o.pet_name),'') is null) then
    raise exception 'Incomplete pet identity';
  end if;
end $verify$;
