-- Keep undo's candidate restoration and empty-visit restriction unchanged.
do $migration$
declare
  core text:=pg_get_functiondef('duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure);
  notify_body text:=pg_get_functiondef('duribun.broadcast_journal()'::regprocedure);
  anchor text:=$old$when 'undo' then$old$;
  branch text:=$new$when 'deleteVisit' then
    if cp.kind is distinct from 'visited' then return invalid; end if;
    perform 1 from public.couple_places p where p.id=target and p.couple_id=space
      and p.kind='visited' and p.removed_at is null and p.revision=(a->>'version')::int for update;
    if not found then return duribun.fail('conflict'); end if;
    insert into duribun.files(path,space,due)
      select ph.path,cp.couple_id,clock_timestamp() from duribun.photos ph where ph.place=cp.id
      on conflict do nothing;
    delete from public.review_photos rp using duribun.photos ph
      where ph.place=cp.id and rp.storage_path=ph.path;
    -- Reviews and photo metadata cascade only from this visit's primary key.
    delete from public.couple_places where id=cp.id and couple_id=space;
    return success || jsonb_build_object('id',cp.id);
  $new$;
begin
  if strpos(core,anchor)=0 or strpos(core,'deleteVisit')>0 or
     strpos(notify_body,$old$when 'visit','undo' then$old$)=0 then
    raise exception 'Unexpected visit or delivery implementation';
  end if;
  execute replace(core,anchor,branch||anchor);
  execute replace(notify_body,$old$when 'visit','undo' then$old$,$new$when 'visit','undo','deleteVisit' then$new$);
end
$migration$;
