-- Both the first-review category resolver and the writer use rating_options.
-- Only accept the new rubric. Never reinterpret an old score as mood.
create or replace function duribun.rating_options(cat public.place_category)
returns table(key text,label text,pos int) language sql immutable as $$
  select k,l,n from (values
    ('restaurant','taste','맛',1),('restaurant','mood','분위기',2),
    ('restaurant','value','가성비',3),('restaurant','satisfaction','만족도',4),
    ('cafe','coffee','커피맛',1),('cafe','dessert','디저트',2),('cafe','mood','분위기',3),
    ('cafe','seat_comfort','좌석편의',4),('cafe','satisfaction','만족도',5),
    ('activity','fun','재미',1),('activity','accessibility','접근성',2),
    ('activity','value','가성비',3),('activity','satisfaction','만족도',4)
  ) as choices(c,k,l,n) where c=cat::text
$$;
revoke all on function duribun.rating_options(public.place_category)
  from public,anon,authenticated,service_role;

-- Keep cleanliness second on historical reviews. Details still reads the
-- stored label and score. No review rows or previous snapshots are rewritten.
do $migration$
declare
  details text := pg_get_functiondef('duribun.details(uuid)'::regprocedure);
  old_order text := 'order by opt.pos,rr.rating_key';
begin
  if cardinality(string_to_array(details, old_order)) <> 2 then
    raise exception 'Unexpected metric ordering in duribun.details';
  end if;
  execute replace(details, old_order,
    $new$order by case when rr.rating_key='cleanliness' then 2 else opt.pos end,rr.rating_key$new$);
end $migration$;
