-- One private bookmark per person, couple and physical venue.
create table duribun.venue_bookmarks (
    space uuid not null, actor uuid not null,
    venue uuid not null references public.places(id) on delete cascade,
    saved_at timestamptz not null default now(),
    primary key(space,actor,venue),
    foreign key(space,actor) references public.couple_members(couple_id,user_id) on delete cascade
);
alter table duribun.venue_bookmarks enable row level security;
revoke all on duribun.venue_bookmarks from public, anon, authenticated, service_role;

-- Carry existing private saves forward without copying any review text.
insert into duribun.venue_bookmarks(space,actor,venue,saved_at)
select f.space,f.actor,p.place_id,max(f.folded_at)
from duribun.review_folds f join public.reviews r on r.id=f.review_id
join public.couple_places p on p.id=r.couple_place_id and p.couple_id=f.space
where p.removed_at is null and p.kind='visited'
group by f.space,f.actor,p.place_id;

create function public.venue_bookmarks(p_space uuid,p_target uuid default null,p_saved boolean default null)
returns uuid[] language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v uuid;
begin
  if not exists (select 1 from public.couple_members m join public.couples c on c.id=m.couple_id
    where c.id=p_space and m.user_id=u and c.status='active') then return null; end if;
  if p_target is not null or p_saved is not null then
    if p_saved is null then return null; end if;
    select place_id into v from public.couple_places
      where id=p_target and couple_id=p_space and kind in ('visited','candidate') and removed_at is null for share;
    if not found then return null; end if;
    if p_saved then
      insert into duribun.venue_bookmarks(space,actor,venue) values(p_space,u,v) on conflict do nothing;
    else
      delete from duribun.venue_bookmarks where space=p_space and actor=u and venue=v;
    end if;
  end if;
  return array(select b.venue from duribun.venue_bookmarks b where b.actor=u and b.space=p_space
    and exists(select 1 from public.couple_places p where p.couple_id=b.space and p.place_id=b.venue
      and p.removed_at is null and p.kind in ('visited','candidate')) order by b.saved_at desc,b.venue);
end $$;
revoke all on function public.venue_bookmarks(uuid,uuid,boolean) from public,anon,service_role;
grant execute on function public.venue_bookmarks(uuid,uuid,boolean) to authenticated;
