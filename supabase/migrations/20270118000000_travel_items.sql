-- Starter accessories use the existing shared room slot. They are never
-- claimed as gifts, so existing couples need no grant or ledger backfill.
do $travel$
declare
  writer text := pg_get_functiondef('duribun.change_growth(uuid,text,jsonb,timestamptz)'::regprocedure);
  old_items constant text := $old$choice in ('pudding','crown','whiskers','rice')$old$;
  new_items constant text := $new$choice in ('pudding','crown','whiskers','rice',
        'backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses')$new$;
  starter constant text := $old$when 'none' then true when 'cherry'$old$;
  slot_check name;
begin
  -- Both projections must change together: old servers see item='none',
  -- while newer servers decode the additional roomItem from growth_state.
  if cardinality(string_to_array(writer,old_items))<>3
     or cardinality(string_to_array(writer,starter))<>2
     or position('backpack' in writer)>0 or position('camera' in writer)>0 then
    raise exception 'Unexpected room item contract';
  end if;

  -- PostgreSQL auto-named the original two-column check. Locate exactly
  -- that constraint even if another table check took the default name.
  select c.conname into strict slot_check
  from pg_catalog.pg_constraint c
  join pg_catalog.pg_attribute r on r.attrelid=c.conrelid and r.attname='room_item'
  join pg_catalog.pg_attribute i on i.attrelid=c.conrelid and i.attname='item'
  where c.conrelid='duribun.growth_book'::regclass and c.contype='c'
    and cardinality(c.conkey)=2 and c.conkey @> array[r.attnum,i.attnum]
    and position('whiskers' in pg_get_constraintdef(c.oid))>0;
  execute format('alter table duribun.growth_book drop constraint %I',slot_check);
  alter table duribun.growth_book
    add constraint growth_book_room_item_check check (
      room_item is null or
      (room_item in ('pudding','crown','whiskers','rice',
        'backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses') and item='none')
    );
  execute replace(replace(writer,old_items,new_items),starter,
    $new$when 'none' then true
      when 'backpack' then true when 'camera' then true
      when 'trailPack' then true when 'filmCamera' then true
      when 'starPack' then true when 'peachCamera' then true
      when 'sunglasses' then true
      when 'cherry'$new$);
end $travel$;
