-- Gender stays private. Only the resulting color travels to the partner.
-- Unspecified profiles use the remaining color, or stable member order.
create or replace function duribun.review_tint(own_gender text, other_gender text, first_member boolean)
returns text language sql immutable set search_path='' as $$
  select case
    when own_gender='female' then 'pink'
    when own_gender='male' then 'blue'
    when other_gender='female' then 'blue'
    when other_gender='male' then 'pink'
    when first_member then 'blue' else 'pink'
  end
$$;
revoke all on function duribun.review_tint(text,text,boolean) from public,anon,authenticated,service_role;

create or replace function duribun.review_style(space_id uuid) returns jsonb
language sql stable set search_path='' as $$
  with members as (
    select m.user_id,r.gender from public.couple_members m
    left join duribun.review_preferences r on r.actor=m.user_id
    where m.couple_id=space_id
  )
  select jsonb_build_object('gender',me.gender,'tint',null,
    'self',duribun.review_tint(me.gender,other.gender,me.user_id<other.user_id),
    'partner',duribun.review_tint(other.gender,me.gender,other.user_id<me.user_id))
  from members me join members other on other.user_id<>me.user_id
  where me.user_id=auth.uid()
$$;
revoke all on function duribun.review_style(uuid) from public,anon,authenticated,service_role;

-- Check both viewing orders without accessing or modifying profile records.
do $check$
declare a text; b text; first_member boolean; x text; y text;
begin
  foreach a in array array['female','male',null] loop
    foreach b in array array['female','male',null] loop
      foreach first_member in array array[true,false] loop
        x:=duribun.review_tint(a,b,first_member);
        y:=duribun.review_tint(b,a,not first_member);
        if x is null or x not in ('pink','blue') or (a='female' and x<>'pink')
          or (a='male' and x<>'blue') or ((a is null or b is null) and x=y)
        then raise exception 'review color mismatch'; end if;
      end loop;
    end loop;
  end loop;
end $check$;
-- Rollback: restore review_style from 20270214000000_review_preferences.sql
-- before dropping duribun.review_tint(text,text,boolean). No row changes.
