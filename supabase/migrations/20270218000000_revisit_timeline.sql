-- Mark only new explicit revisits. Never infer disclosure from editable dates.
alter table public.couple_places add column optional_revisit boolean not null default false;
do $timeline$
declare
  ins text:=pg_get_functiondef('duribun.repeat_visit(jsonb,uuid)'::regprocedure);
  det text:=pg_get_functiondef('duribun.details(uuid)'::regprocedure);
  browse text:=pg_get_functiondef('duribun.browse(uuid,jsonb)'::regprocedure);
  notify_review text:=pg_get_functiondef('duribun.push_review_change()'::regprocedure);
begin
  ins:=replace(ins,'insert into public.couple_places(couple_id,place_id,created_by,kind,visit_date,visit_time,memo,',
    'insert into public.couple_places(optional_revisit,couple_id,place_id,created_by,kind,visit_date,visit_time,memo,');
  ins:=replace(ins,'values(space,original.place_id','values(true,space,original.place_id');
  det:=replace(det,'c."myRated" and c."partnerRated" and not r.incomplete',
    '(c."myRated" or exists(select from public.couple_places p where p.id=c.id and p.optional_revisit)) and c."partnerRated" and not r.incomplete');
  det:=replace(det,$a$'venueId',cp.place_id,$a$,$b$'venueId',cp.place_id,'optionalRevisit',cp.optional_revisit,$b$);
  det:=replace(det,$a$'myRating',v."myRating")$a$,$b$'myRating',v."myRating",
        'partnerRating',v."partnerRating",'partnerRated',v."partnerRated",
        'optionalRevisit',related.optional_revisit,
        'entries',array(select jsonb_build_object('mine',r.author_id=auth.uid(),
          'comment',r.one_line_review,'rating',r.rating,
          'labels',array(select t.label from public.review_tags rt join public.tags t on t.id=rt.tag_id
            where rt.review_id=r.id order by t.sort_order,t.label))
          from public.reviews r where r.couple_place_id=v.id and not r.incomplete
            and (r.author_id=auth.uid() or v."myRated" or related.optional_revisit)
          order by (r.author_id=auth.uid()) desc))$b$);
  browse:=replace(browse,$a$'photos',duribun.visit_photos(p.id)$a$,$b$'photos',duribun.visit_photos(p.id),
          'optionalRevisit',(select optional_revisit from public.couple_places where id=p.id),
          'partnerPreview',case when p."partnerRated" and (select optional_revisit from public.couple_places where id=p.id)
            then (select r.one_line_review from public.reviews r where r.couple_place_id=p.id and r.author_id<>auth.uid() and not r.incomplete)
            else p."partnerPreview" end$b$);
  notify_review:=replace(notify_review,'where id=t and removed_at is null','where id=t and not optional_revisit and removed_at is null');
  if ins not like '%optional_revisit%' or ins not like '%values(true,space,original.place_id%'
    or det not like '%p.optional_revisit%' or det not like '%related.optional_revisit%' or det not like '%cp.optional_revisit%'
    or browse not like '%optionalRevisit%' or notify_review not like '%not optional_revisit%'
  then raise exception 'Unexpected revisit projection'; end if;
  execute ins;
  execute det;
  execute browse;
  execute notify_review;
end $timeline$;
