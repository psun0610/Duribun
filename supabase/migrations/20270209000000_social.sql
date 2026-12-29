-- A new, opt-in recommendation surface. Legacy public/friends views stay revoked.
-- No private author names, captions, address data or image bytes are copied.
create table duribun.social_profile (
    space uuid primary key references public.couples on delete cascade,
    handle uuid not null unique default gen_random_uuid(),
    title text not null default '두리 커플' check(length(title) between 1 and 24),
    intro text not null default '' check(length(intro)<=80)
);
create table duribun.social_selection (
    space uuid references public.couples on delete cascade,
    actor uuid references public.profiles on delete cascade,
    scope smallint not null default 0 check(scope between 0 and 2),
    fields integer not null default 31 check(fields between 0 and 63),
    primary key(space,actor)
);
create table duribun.social_post (
    id uuid primary key default gen_random_uuid(),
    entry uuid not null unique references public.couple_places on delete cascade,
    scope smallint not null check(scope between 0 and 2),
    fields integer not null check(fields between 0 and 63),
    published timestamptz not null default clock_timestamp()
);
create index social_order on duribun.social_post(published desc,id);
create table duribun.social_edge (
    src uuid references public.couples on delete cascade,
    dst uuid references public.couples on delete cascade,
    kind text check(kind in ('friend','follow','block')),
    primary key(src,dst,kind), check(src<>dst)
);
create index social_edge_target on duribun.social_edge(dst);
create table duribun.social_flag (
    space uuid references public.couples on delete cascade,
    post uuid references duribun.social_post on delete cascade,
    reported boolean not null default false,
    primary key(space,post)
);
create table duribun.social_invite (
    space uuid primary key references public.couples on delete cascade,
    code text unique not null,
    expires timestamptz not null
);
create table duribun.social_attempt (
    space uuid primary key references public.couples on delete cascade,
    since timestamptz not null,
    tries integer not null default 1
);
create table duribun.social_source (
    saved uuid primary key references public.couple_places on delete cascade,
    post uuid not null references duribun.social_post on delete cascade
);
create table duribun.social_exclusion (
    entry uuid primary key references public.couple_places on delete cascade
);
-- A newly completed pair can be published once. Settings changes never
-- backfill existing visits. A removed or unfinished review withdraws the pair.
create function duribun.social_completion() returns trigger
language plpgsql security definer set search_path='' as $fn$
declare
    item uuid; audience integer; mask integer; owner uuid;
begin
    item := case when tg_op='DELETE' then old.couple_place_id else new.couple_place_id end;
    if tg_op='DELETE' or new.incomplete then
        delete from duribun.social_post where entry=item;
        return null;
    end if;
    if tg_op='UPDATE' and not old.incomplete then return null; end if;
    select cp.couple_id into owner from public.couple_places cp
        join public.places pl on pl.id=cp.place_id
        where cp.id=item and cp.kind='visited' and cp.removed_at is null and pl.provider='kakao'
          and cp.live_query is not null and cp.user_place_name is not null and cp.user_region_code is not null
          and not exists(select from duribun.social_exclusion e where e.entry=item);
    if owner is null then return null; end if;
    select min(s.scope),bit_and(s.fields) into audience,mask
      from public.couple_members m join duribun.social_selection s on s.space=m.couple_id and s.actor=m.user_id
      join public.reviews r on r.author_id=m.user_id and r.couple_place_id=item and not r.incomplete
      where m.couple_id=owner having count(*)=2;
    if audience>0 and mask>0 then
        insert into duribun.social_post(entry,scope,fields) values (item,audience,mask) on conflict(entry) do nothing;
    end if;
    return null;
end $fn$;
create trigger social_on_review after insert or delete or update of incomplete on public.reviews
for each row execute function duribun.social_completion();

create function duribun.social_open(who uuid, other_space uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select from public.couples c where c.id=other_space and c.status='active'
    and (select count(*) from public.couple_members m where m.couple_id=c.id)=2)
    and not exists(select from duribun.social_edge e where e.kind='block' and
      ((e.src=who and e.dst=other_space) or (e.src=other_space and e.dst=who)))
$$;
create function duribun.social_visible(who uuid) returns setof duribun.social_post
language sql stable set search_path='' as $$
  select p.* from duribun.social_post p
  join public.couple_places c on c.id=p.entry
  where p.scope>0 and p.fields>0 and c.kind='visited' and c.removed_at is null
    and duribun.social_open(who,c.couple_id)
    and not exists(select from duribun.social_flag f where f.space=who and f.post=p.id)
    and (who=c.couple_id or p.scope=2 or exists(select from duribun.social_edge e where
        e.kind='friend' and e.src=who and e.dst=c.couple_id))
    and (select count(*) from public.reviews r join public.couple_members m on m.user_id=r.author_id
         where r.couple_place_id=c.id and not r.incomplete and m.couple_id=c.couple_id)=2
    and (select count(*) from duribun.social_selection s join public.couple_members m on m.user_id=s.actor and m.couple_id=s.space
         where s.space=c.couple_id and s.scope>=p.scope and (s.fields & p.fields)=p.fields)=2
$$;

-- One most recent mutually answered public review per couple. Never count
-- private, unanswered, blocked or friends-only responses in public figures.
create function duribun.social_totals(who uuid, venue uuid) returns jsonb
language sql stable set search_path='' as $$
  with eligible as (
    select distinct on (cp.couple_id) cp.couple_id, all_votes.together
    from duribun.social_visible(who) p join public.couple_places cp on cp.id=p.entry
    join lateral (
      select bool_and(to_jsonb(r)->>'recommendation'='yes') as together
      from public.reviews r where r.couple_place_id=p.entry and not r.incomplete
      having count(to_jsonb(r)->>'recommendation')=2
    ) all_votes on true
    where p.scope=2 and (p.fields & 1)>0 and cp.place_id=venue
    order by cp.couple_id,p.published desc,p.id
  )
  select jsonb_build_object('answered',count(*),'agreed',count(*) filter(where together)) from eligible
$$;

-- This projection never goes to the browser. Only the Server Action sees
-- _query, _region and _provider to verify the current branch by ID on demand.
create function duribun.social_card(who uuid, p duribun.social_post) returns jsonb
language sql stable set search_path='' as $$
  select duribun.social_totals(who,cp.place_id)||jsonb_strip_nulls(jsonb_build_object(
    'id',p.id,'scope',p.scope,'handle',pr.handle,'title',pr.title,'intro',pr.intro,
    '_query',cp.live_query,'_provider',pl.provider_place_id,'_region',cp.user_region_code,
    'category',c.category,'mine',cp.couple_id=who,
    'friend',exists(select from duribun.social_edge where src=who and dst=cp.couple_id and kind='friend'),
    'following',exists(select from duribun.social_edge where src=who and dst=cp.couple_id and kind='follow'),
    'followers',(select count(*) from duribun.social_edge where dst=cp.couple_id and kind='follow'),
    'follows',(select count(*) from duribun.social_edge where src=cp.couple_id and kind='follow'),
    'count',(select count(*) from duribun.social_visible(who) v join public.couple_places a on a.id=v.entry where a.couple_id=cp.couple_id),
    'saved',exists(select from public.couple_places own where own.couple_id=who and own.place_id=cp.place_id and own.removed_at is null),
    'average',case when (p.fields & 2)>0 then (select round(avg(rating),1) from public.reviews where couple_place_id=p.entry and not incomplete) end,
    'reviews',array(select jsonb_strip_nulls(jsonb_build_object(
      'vote',case when (p.fields & 1)>0 then to_jsonb(r)->>'recommendation' end,
      'reason',case when (p.fields & 1)>0 and to_jsonb(r)->>'recommendation' is not null
        then nullif(to_jsonb(r)->>'recommendation_reason','') end,
      'comment',case when (p.fields & 32)>0 and to_jsonb(r)->>'share_comment'='true' then nullif(r.one_line_review,'') end,
      'scores',case when (p.fields & 4)>0 then array(select jsonb_build_object('label',rating_label,'value',score)
        from public.review_ratings where review_id=r.id order by rating_key) end
    )) from public.reviews r where r.couple_place_id=p.entry and not r.incomplete order by r.id),
    'tags',array(select distinct t.label from public.reviews r join public.review_tags rt on rt.review_id=r.id
      join public.tags t on t.id=rt.tag_id where r.couple_place_id=p.entry and not r.incomplete and (p.fields & 8)>0 order by t.label),
    'photos',array(select f.id from duribun.photos f where f.place=p.entry and f.share_included and (p.fields & 16)>0
      order by f.is_cover desc,f.display_slot nulls last,f.added desc,f.id desc)
  )) from public.couple_places cp join duribun.entries c on c.id=cp.id
    join public.places pl on pl.id=cp.place_id join duribun.social_profile pr on pr.space=cp.couple_id
    where cp.id=p.entry
$$;
-- Only the authenticated server may choose p_user. The resolved membership
-- is checked again here for every photo read, relation change and pick.
create function public.v2_social(p_user uuid,p_space uuid,p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare
    who uuid; rival uuid; item uuid; target uuid; handle_value uuid;
    rec duribun.social_post; view_body jsonb; post_row record; profile duribun.social_profile;
    entry_id uuid; saved_id uuid; source uuid; category_value public.place_category;
    invite_code_value text; label text; area text; amount integer; scope_val integer; flags integer;
    ok jsonb:='{"ok":true}'::jsonb; invalid jsonb:='{"ok":false,"error":"invalid"}'::jsonb;
    missing jsonb:='{"ok":false,"error":"missing"}'::jsonb;
begin
    if p_user is null or p_space is null or p_action is null or
       jsonb_typeof(p_input) is distinct from 'object' or length(p_input::text)>2048 then return invalid; end if;
    select c.id into who from public.couples c join public.couple_members m on m.couple_id=c.id
      where m.user_id=p_user and c.id=p_space and duribun.social_open(c.id,c.id) for update of c;
    if who is null then return '{"ok":false,"error":"expired"}'::jsonb; end if;

    if p_action='photo' then
        select f.path into label from duribun.social_visible(who) v
          join duribun.photos f on f.place=v.entry where v.id=(p_input->>'post')::uuid
          and (v.fields & 16)>0 and f.id=(p_input->>'photo')::uuid and f.share_included;
        if not found then return missing; end if;
        return ok||jsonb_build_object('path',label);
    end if;
    if p_action='feed' then
        -- Never resolve a whole catalogue, just one screen of authorized records.
        select coalesce(jsonb_agg(duribun.social_card(who,v) order by v.published desc,v.id),'[]') into view_body
          from (select s.* from duribun.social_visible(who) s join public.couple_places c on c.id=s.entry
            where ((p_input->>'mine')::boolean is true)=(c.couple_id=who)
              and (not(p_input?'handle') or c.couple_id=(select space from duribun.social_profile where handle=(p_input->>'handle')::uuid))
            order by s.published desc,s.id offset greatest(0,coalesce((p_input->>'offset')::integer,0)) limit 6) v;
        return ok||jsonb_build_object('cards',view_body);
    end if;
    if p_action='source' then
        select pr.title into label from duribun.social_source src join duribun.social_visible(who) s on s.id=src.post
          join public.couple_places cp on cp.id=src.saved join public.couple_places original on original.id=s.entry
          join duribun.social_profile pr on pr.space=original.couple_id
          where cp.id=(p_input->>'entry')::uuid and cp.couple_id=who and cp.removed_at is null;
        return ok||jsonb_build_object('source',label);
    end if;
    if p_action in ('hide','report','card','withdraw','pick') then
        select * into rec from duribun.social_visible(who) v where v.id=(p_input->>'post')::uuid;
        if not found then return missing; end if;
        select cp.couple_id,cp.place_id,e.category into rival,source,category_value
          from public.couple_places cp join duribun.entries e on e.id=cp.id where cp.id=rec.entry;
        if p_action='card' then return ok||jsonb_build_object('card',duribun.social_card(who,rec)); end if;
        if p_action='withdraw' and who=rival then
            insert into duribun.social_exclusion values(rec.entry) on conflict do nothing;
            delete from duribun.social_post where id=rec.id;
            return ok;
        end if;
        if who=rival then return invalid; end if;
        if p_action in ('hide','report') then
            insert into duribun.social_flag values(who,rec.id,p_action='report') on conflict do nothing;
            return ok;
        elsif p_action='pick' then
            -- The destination has its own label and region. No private source
            -- keyword or response text is copied to the receiving journal.
            label:=btrim(p_input->>'label'); area:=p_input->>'area';
            if label is null or length(label) not between 1 and 76 or area is null or
               p_input->>'provider' is distinct from (select provider_place_id from public.places where id=source)
               or area<>(select user_region_code from public.couple_places where id=rec.entry) then return invalid; end if;
            select id into saved_id from public.couple_places where couple_id=who and place_id=source
                and removed_at is null order by created_at desc limit 1;
            if found then return ok||jsonb_build_object('saved',saved_id,'existing',true); end if;
            delete from public.couple_places where couple_id=who and place_id=source and removed_at is not null;
            insert into public.couple_places(couple_id,place_id,created_by,kind,user_place_name,user_region_code,
                journal_address,journal_category,live_query,pending_category,category_deferred)
              values(who,source,p_user,'candidate',label,area,'미상',category_value,area||' '||label,
                     category_value is null,category_value is null) returning id into saved_id;
            insert into duribun.interests(place,actor) values(saved_id,p_user);
            insert into duribun.social_source values(saved_id,rec.id);
            return ok||jsonb_build_object('saved',saved_id);
        end if;
        return invalid;
    end if;

    insert into duribun.social_profile(space) values(who) on conflict do nothing;
    select * into profile from duribun.social_profile where space=who;
    if p_action='profile' then
        label:=btrim(p_input->>'title');
        if label is null or length(label) not between 1 and 24 or length(p_input->>'intro')>80 then return invalid; end if;
        update duribun.social_profile set title=label,intro=coalesce(btrim(p_input->>'intro'),'') where space=who;
        return ok;
    end if;
    if p_action in ('settings','configure','exclude') then
        entry_id:=(p_input->>'entry')::uuid;
        if entry_id is not null and not exists(select from public.couple_places where id=entry_id and
             couple_id=who and removed_at is null) then return missing; end if;
        if p_action='exclude' then
            if entry_id is null then return invalid; end if;
            if (p_input->>'excluded')::boolean then
                insert into duribun.social_exclusion values(entry_id) on conflict do nothing;
                delete from duribun.social_post where entry=entry_id;
            else delete from duribun.social_exclusion where entry=entry_id;
            end if;
        elsif p_action='configure' then
            scope_val:=(p_input->>'scope')::integer; flags:=(p_input->>'fields')::integer;
            if scope_val is null or flags is null or scope_val not between 0 and 2 or flags not between 0 and 63 then return invalid; end if;
            insert into duribun.social_selection values(who,p_user,scope_val,flags)
              on conflict(space,actor) do update set scope=excluded.scope,fields=excluded.fields;
            -- Decrease-only snapshots: raising permission later cannot republish.
            update duribun.social_post p set scope=least(p.scope,scope_val),fields=p.fields & flags
              from public.couple_places c where c.id=p.entry and c.couple_id=who;
        end if;
        return ok||jsonb_build_object('title',profile.title,'intro',profile.intro,
            'scope',coalesce((select scope from duribun.social_selection where space=who and actor=p_user),0),
            'fields',coalesce((select fields from duribun.social_selection where space=who and actor=p_user),31),
            'partner',coalesce((select scope from duribun.social_selection where space=who and actor<>p_user),0),
            'partnerFields',coalesce((select fields from duribun.social_selection where space=who and actor<>p_user),31),
            'publishedScope',(select scope from duribun.social_visible(who) v where v.entry=entry_id),
            'publishedFields',(select fields from duribun.social_visible(who) v where v.entry=entry_id),
            'manual',(select provider_place_id is null from duribun.entries e where e.id=entry_id and e.couple_id=who),
            'placeTitle',(select e.name from duribun.entries e where e.id=entry_id and e.couple_id=who),
            'card',case when p_action='settings' and p_input->>'inspect'='true' then
                (select duribun.social_card(who,v) from duribun.social_visible(who) v where v.entry=entry_id) end,
            'complete',(select count(*)=2 from public.reviews r where r.couple_place_id=entry_id and not r.incomplete),
            'excluded',exists(select from duribun.social_exclusion where entry=entry_id));
    end if;

    if p_action='friends' then
        return ok||jsonb_build_object('people',array(
           select jsonb_build_object('handle',p.handle,'title',p.title,'intro',p.intro,'kind',e.kind)
           from duribun.social_edge e join duribun.social_profile p on p.space=e.dst
           where e.src=who and (e.kind='block' or duribun.social_open(who,e.dst)) order by p.title,p.handle),
           'code',(select code from duribun.social_invite where space=who and expires>clock_timestamp()));
    end if;
    if p_action='cancel' then delete from duribun.social_invite where space=who; return ok; end if;
    if p_action='invite' then
        loop
            invite_code_value:='H'||substr(upper(replace(gen_random_uuid()::text,'-','')),1,5);
            exit when not exists(select from duribun.social_invite where code=invite_code_value)
             and not exists(select from public.couples where invite_code=invite_code_value);
        end loop;
        insert into duribun.social_invite values(who,invite_code_value,clock_timestamp()+interval '24 hours')
        on conflict(space) do update set code=excluded.code,expires=excluded.expires;
        return ok||jsonb_build_object('code',invite_code_value);
    end if;
    if p_action in ('preview','accept') then
        insert into duribun.social_attempt(space,since) values(who,clock_timestamp()) on conflict(space)
        do update set tries=case when social_attempt.since<clock_timestamp()-interval '10 minutes' then 1 else social_attempt.tries+1 end,
          since=case when social_attempt.since<clock_timestamp()-interval '10 minutes' then clock_timestamp() else social_attempt.since end
          returning tries into amount;
        if amount>20 then return '{"ok":false,"error":"limit"}'::jsonb; end if;
        select space into rival from duribun.social_invite where code=p_input->>'code' and expires>clock_timestamp() for update;
        if rival is null or not duribun.social_open(who,rival) then return '{"ok":false,"error":"code"}'::jsonb; end if;
        if rival=who then return '{"ok":false,"error":"own"}'::jsonb; end if;
        select * into profile from duribun.social_profile where space=rival;
        if p_action='preview' then
            return ok||jsonb_build_object('handle',profile.handle,'title',profile.title,'intro',profile.intro);
        end if;
        if profile.handle is distinct from (p_input->>'handle')::uuid then return invalid; end if;
    else
        select space into rival from duribun.social_profile where handle=(p_input->>'handle')::uuid;
        if rival is null or rival=who then return invalid; end if;
    end if;
    -- Serialize opposite directions of the same relationship without a table lock.
    perform pg_advisory_xact_lock(hashtextextended(least(who,rival)::text||greatest(who,rival)::text,0));
    if p_action='unblock' then
       delete from duribun.social_edge where src=who and dst=rival and kind='block';
    elsif not duribun.social_open(who,rival) then return missing;
    elsif p_action='accept' then
        delete from duribun.social_invite where space=rival and code=p_input->>'code';
        if not found then return missing; end if;
        insert into duribun.social_edge values(who,rival,'friend'),(rival,who,'friend') on conflict do nothing;
    elsif p_action='unfriend' then
        delete from duribun.social_edge where kind='friend' and ((src=who and dst=rival) or (dst=who and src=rival));
    elsif p_action='block' then
        delete from duribun.social_edge where kind<>'block' and ((src=who and dst=rival) or (dst=who and src=rival));
        insert into duribun.social_edge values(who,rival,'block') on conflict do nothing;
    elsif p_action='follow' then
        insert into duribun.social_edge values(who,rival,'follow') on conflict do nothing;
    elsif p_action='unfollow' then
        delete from duribun.social_edge where src=who and dst=rival and kind='follow';
    else return invalid; end if;
    return ok;
exception when invalid_text_representation or check_violation or numeric_value_out_of_range then
    return invalid;
end $fn$;

revoke all on function duribun.social_completion(),duribun.social_open(uuid,uuid),
 duribun.social_visible(uuid),duribun.social_totals(uuid,uuid),duribun.social_card(uuid,duribun.social_post),
 public.v2_social(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.v2_social(uuid,uuid,text,jsonb) to service_role;
do $$
declare obj text;
begin
  foreach obj in array array['social_profile','social_selection','social_post','social_edge',
    'social_flag','social_invite','social_attempt','social_source','social_exclusion'] loop
      execute format('alter table duribun.%I enable row level security',obj);
      execute format('revoke all on duribun.%I from public,anon,authenticated,service_role',obj);
  end loop;
end $$;
