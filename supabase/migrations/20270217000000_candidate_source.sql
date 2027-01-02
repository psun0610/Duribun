-- The list exposes only whether our own candidate came from a pick.
-- Source names still require the current social_visible check at expansion.
do $migration$
declare
  body text := pg_get_functiondef('duribun.browse(uuid,jsonb)'::regprocedure);
  anchor text := $anchor$'photos',duribun.visit_photos(p.id)) ||$anchor$;
begin
  if position('hasPickSource' in body)>0 or
     position('from duribun.cards where couple_id=space' in body)=0 or
     array_length(string_to_array(body,anchor),1)<>2 then
    raise exception 'Unexpected candidate list projection';
  end if;
  execute replace(body,anchor,anchor || $append$
        case when p.kind='candidate' then jsonb_build_object('hasPickSource',
          exists(select 1 from duribun.social_source src where src.saved=p.id))
        else '{}'::jsonb end ||$append$);
end
$migration$;
