-- Include other visits' visible photos in the same authorised snapshot.
-- The selected visit already carries its photo list at the top level.
do $album$
declare
  def text:=pg_get_functiondef('duribun.details(uuid)'::regprocedure);
  anchor text:=$a$'optionalRevisit',related.optional_revisit,$a$;
begin
  if cardinality(string_to_array(def,anchor))<>2 or position('related.couple_id=cp.couple_id' in def)=0
    or position('related.place_id=cp.place_id' in def)=0 or position('v.id=related.id' in def)=0 then
    raise exception 'Unexpected visit projection';
  end if;
  execute replace(def,anchor,anchor||$b$
        'version',v.version,
        'photos',case when v.id<>target then array(
          select jsonb_build_object('id',f.id,'path',f.path,'mine',f.actor=auth.uid(),
            'category',f.category,'cover',f.is_cover,'capturedOn',f.captured_on)
            || case when f.actor=auth.uid() then jsonb_build_object('shareIncluded',own.share_included)
                    else '{}'::jsonb end
          from duribun.ordered_photos f
          left join duribun.photos own on own.id=f.id and own.actor=auth.uid()
          where f.place=v.id
          order by f.is_cover desc,f.display_slot nulls last,f.added desc,f.id desc)
          else array[]::jsonb[] end,$b$);
end $album$;
