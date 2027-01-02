-- Expose creation times only for reviews already readable by the caller.
do $recent$
declare
  old_def text := pg_get_functiondef('duribun.browse(uuid,jsonb)'::regprocedure);
  target text := $old$'optionalRevisit',(select optional_revisit from public.couple_places where id=p.id),
          'partnerPreview',case when p."partnerRated" and (select optional_revisit from public.couple_places where id=p.id)
            then (select r.one_line_review from public.reviews r where r.couple_place_id=p.id and r.author_id<>auth.uid() and not r.incomplete)
            else p."partnerPreview" end$old$;
  new_def text;
begin
  if array_length(string_to_array(old_def,target),1) is distinct from 2 then
    raise exception 'Unexpected visit review projection';
  end if;
  new_def := replace(old_def,target,$new$'optionalRevisit',cp.optional_revisit,
          'myReviewAt',mine.created_at,
          'partnerReviewAt',peer.created_at,
          'partnerRating',peer.rating,
          'partnerPreview',coalesce(peer.one_line_review,'')$new$);
  new_def := replace(new_def,'from page p)', $joins$from page p
        join public.couple_places cp on cp.id=p.id and cp.couple_id=space
        left join public.reviews mine on mine.couple_place_id=p.id and mine.author_id=auth.uid()
          and p."myRated" and not mine.incomplete
        left join public.reviews peer on peer.couple_place_id=p.id and peer.author_id<>auth.uid()
          and p."partnerRated" and (p."myRated" or cp.optional_revisit) and not peer.incomplete
        order by p.date desc nulls last,(p.mine and p.partner) desc,p.latest desc nulls last,
          p.created_at desc,p.id)$joins$);
  if array_length(string_to_array(old_def,'from page p)'),1) is distinct from 2 then
    raise exception 'Unexpected browse pagination';
  end if;
  execute new_def;
end $recent$;
