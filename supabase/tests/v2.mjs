// Disposable PostgreSQL only. Auth, Storage metadata and grants are fixtures.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { verifyGrowth, verifyReactions } from './growth.mjs'
import { verifyRestaurantMood } from './restaurant-mood.mjs'
import { verifyRecordedAt } from './recorded-at.mjs'
import { verifyDelivery } from './wardrobe.mjs'
import { verifyJournalDelivery } from './journalDelivery.mjs'
import { verifyReviewComment } from './review-comment.mjs'
import { verifyPlaceCover } from './place-cover.mjs'
import { verifyPhotoOrder } from './photo-order.mjs'
import { verifyPhotoDate } from './photo-date.mjs'
import { verifyCare } from './daily-care.mjs'
import { verifyTravelItems } from './travel-items.mjs'

const db = new PGlite({ extensions: { pgcrypto } })
const sql = async (query, params = []) => (await db.query(query, params)).rows[0]
const [A,B,C,D,E,F] = Array.from({length:6},()=>uuid())
const as = async user => {
    await db.exec("reset role; set role authenticated; set test.uid='"+user+"'")
}
const rpc = async (action, input = {}) =>
    (await sql("select public.v2($1,$2::jsonb) as result",[action, JSON.stringify({requestId:uuid(),...input})])).result
const ok = async (...args) => {
    const result = await rpc(...args)
    assert.equal(result.ok,true, args[0]+' '+JSON.stringify(result))
    return result
}
const fails = async (action, input, reason) => assert.equal((await rpc(action,input)).error,reason,action)
const addPhoto = async (user,id) => {
    const requestId=uuid(), path='v2/'+user+'/'+requestId+'.webp'
    const data={id,path,requestId}
    await ok('stagePhoto',data)
    await db.exec('reset role')
    await sql("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[path])
    await as(user)
    const saved=await ok('addPhoto',data)
    assert.equal(typeof saved.photoId,'string')
    assert.equal((await ok('addPhoto',data)).photoId,saved.photoId)
    assert.equal((await ok('receipt',{requestId})).result.photoId,saved.photoId)
    assert.equal((await ok('detail',{id})).place.photos.find(p=>p.path===path).id,saved.photoId)
    return path
}
const ratings = (score, labels=['커피맛','디저트','분위기','좌석편의','만족도']) =>
    labels.map(label=>({label,score}))
try {
await db.exec(readFileSync(new URL('./isolated.sql',import.meta.url),'utf8'))
const legacySpace=uuid(), records=[uuid(),uuid(),uuid()]
const oldVisit=uuid()
const base = new URL('../migrations/',import.meta.url)
for (const file of readdirSync(base).filter(f=>f.endsWith('.sql')).sort()) {
  if(file.includes('private_journal')) {
    for (const id of [A,B,C,D,E,F]) {
      await sql('insert into auth.users values ($1)',[id])
      await sql("insert into profiles(id,display_name) values ($1,'fixture')",[id])
    }
    await sql("insert into couples(id,name,invite_code,friend_code) values($1,'old','OLD123','OLD456')",[legacySpace])
    await sql('insert into couple_members(couple_id,user_id) values($1,$2),($1,$3)',[legacySpace,E,F])
    for(const [i,id] of records.entries()) {
      const place=uuid()
      await sql("insert into places(id,provider,name,category) values($1,'manual','old','cafe')",[place])
      await sql("insert into couple_places(id,couple_id,place_id,created_by,is_public) values($1,$2,$3,$4,true)",[id,legacySpace,place,E])
      if(!i) continue
      const reviewId=uuid()
      await sql("insert into reviews(id,couple_place_id,author_id,rating,one_line_review) values($1,$2,$3,4.2,'old')",[reviewId,id,E])
      if(i===2) continue
      await sql("insert into review_tags select $1,id from tags limit 1",[reviewId])
      await sql("insert into review_ratings(review_id,rating_key,rating_label,score) values($1,'overall','old',4)",[reviewId])
      await sql("insert into review_photos(review_id,kind,storage_path) select $1,'place_food','old/'||n from generate_series(1,11)n",[reviewId])
      await sql("insert into storage.objects(bucket_id,name) select 'review-photos',storage_path from review_photos")
    }
    // Simulate a failed cutover and retry in the same isolated database.
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    assert.equal((await sql("select count(*)::int n from duribun.photos")).n,11)
    await db.exec('rollback')
  }
  if(file.includes('private_memories')) {
    // Existing v2 entries have a total only. Keep it, and never infer a new
    // user-chosen pin from an old provider coordinate.
    const place=uuid()
    await sql("insert into places(id,provider,provider_place_id,name,category,latitude,longitude) values($1,'kakao','1','old','cafe',37,127)",[place])
    await sql("insert into couple_places(id,couple_id,place_id,created_by,kind) values($1,$2,$3,$4,'visited')",[oldVisit,legacySpace,place,E])
    await sql("insert into reviews(couple_place_id,author_id,rating,one_line_review) values($1,$2,3.5,'old')",[oldVisit,E])
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    assert.equal((await sql("select count(*)::int n from duribun.photos")).n,11)
    await db.exec('rollback')
    assert.equal((await sql("select count(*)::int n from reviews")).n,3)
  }
  if(file.includes('live_query')) {
    // Exercise the existing RPC in this backend before renaming its private writer.
    await as(E)
    await fails('visit',{id:uuid()},'not_found')
    await db.exec('reset role')
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    assert.equal((await sql('select count(live_query)::int n from couple_places')).n,0)
    await db.exec('rollback')
    assert.equal((await sql("select to_regprocedure('duribun.change_place_core(text,jsonb,uuid,uuid)') f")).f,null)
    assert.equal((await sql("select count(*)::int n from information_schema.columns where table_schema='public' and table_name='couple_places' and column_name='live_query'")).n,0)
  }
  if(file.includes('auto_category')) {
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    assert.equal((await sql('select count(*)::int n from couple_places where pending_category')).n,0)
    await as(E)
    const prior=(await ok('detail',{id:oldVisit})).place
    assert.equal(prior.autoCategory,undefined)
    assert.equal(prior.category,'cafe')
    await db.exec('rollback')
    assert.equal((await sql("select is_nullable from information_schema.columns where table_schema='public' and table_name='places' and column_name='category'")).is_nullable,'NO')
    assert.equal((await sql("select to_regprocedure('duribun.metric_category(jsonb)') f")).f,null)
  }
  if(file.includes('journal_broadcast')) {
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    await db.exec('rollback')
    assert.equal((await sql("select to_regprocedure('duribun.broadcast_journal()') f")).f,null)
  }
  if(file.includes('pair_onboarding')) {
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    await db.exec('rollback')
    assert.equal((await sql("select to_regclass('duribun.pair_settings') f")).f,null)
    await as(E)
    assert.equal((await ok('state')).pair,undefined)
    await db.exec('reset role')
  }
  if(file.includes('photo_consent')) {
    await db.exec('begin')
    await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    await db.exec('rollback')
    assert.equal(await sql("select 1 from information_schema.columns where table_schema='duribun' and table_name='photos' and column_name='share_included'"),undefined)
  }
  if(file==='20270102000000_growth.sql') {
    await verifyGrowth(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),
      {db,sql,A,B,E,as,ok,fails,ratings,addPhoto})
  }
  if(file==='20270103000000_pet_reaction.sql') {
    await verifyReactions(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails})
  }
  if(file==='20270104010000_optional_review_photos.sql') {
    const migration=readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n')
    await as(E)
    const {place,tags}=await ok('detail',{id:oldVisit})
    const edit={id:oldVisit,version:place.version,metrics:ratings(5),comment:'edited',tagIds:[tags[0].id]}
    await fails('review',edit,'photo_required')
    await db.exec('reset role; begin')
    await db.exec(migration)
    await as(E)
    await ok('review',edit)
    assert.equal((await ok('detail',{id:oldVisit})).place.myReview.previousRating,3.5)
    await db.exec('reset role')
    assert.equal((await sql(`select count(*)::int n from pg_proc
      where oid='duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure
        and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute')
          or has_function_privilege('service_role',oid,'execute'))`)).n,0)
    await assert.rejects(db.exec(migration),/Unexpected review photo checks/)
    await db.exec('rollback')
    await as(E)
    assert.deepEqual((await ok('detail',{id:oldVisit})).place,place)
    await fails('review',edit,'photo_required')
    await db.exec('reset role')
  }
  if(file==='20270108000000_restaurant_mood.sql') {
    await verifyRestaurantMood(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,E,F,as,ok,fails})
  }
  if(file==='20270106000000_list_recorded_at.sql') {
    await verifyRecordedAt(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,F,as,ok,ratings})
  }
  if(file==='20270104000000_wardrobe_delivery.sql') {
    await verifyDelivery(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails})
  }
  if(file==='20270107000000_journal_delivery.sql') {
    await verifyJournalDelivery(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok})
  }
  if(file==='20270109000000_review_comment.sql') {
    await verifyReviewComment(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,E,F,as,ok,fails,ratings})
  }
  if(file==='20270110000000_place_cover.sql') {
    await verifyPlaceCover(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails,ratings,addPhoto})
  }
  if(file==='20270119000000_photo_order.sql') {
    await verifyPhotoOrder(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails,ratings,addPhoto})
  }
  if(file==='20270120000000_photo_date.sql') {
    await verifyPhotoDate(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails,ratings,addPhoto})
  }
  if(file==='20270117000000_daily_care.sql') {
    await verifyCare(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails,ratings})
  }
  if(file==='20270201000000_pair_growth.sql') {
    const {verifyPairGrowth} = await import('./pair-growth.mjs')
    await verifyPairGrowth(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails,ratings})
  }
  if(file.endsWith('_venue_bookmarks.sql')){
    await db.exec('begin')
    try {
      await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
      await as(A)
      await ok('create',{name:'test'})
      const {code}=await ok('state')
      await as(B)
      await ok('join',{code})
      await as(A)
      const {coupleId}=await ok('state')
      const marks=async(id=null,save=null)=>(await sql('select public.venue_bookmarks($1,$2,$3) as ids',[coupleId,id,save])).ids
      const {id}=await ok('register',{kind:'visited',userRegionCode:'서울',userPlaceName:'카페',category:'cafe',providerId:'99121',liveQuery:'서울 카페',date:'2024-02-29'})
      const {place}=await ok('detail',{id})
      assert.deepEqual(await marks(),[])
      assert.deepEqual(await marks(id,true),[place.venueId])
      const next=await ok('register',{kind:'visited',revisitId:id,version:place.version,date:'2024-03-01'})
      assert.deepEqual(await marks(next.id,true),[place.venueId])
      await as(B)
      assert.deepEqual(await marks(),[])
      await as(E)
      assert.equal(await marks(id,true),null)
      await as(A)
      assert.equal(await marks(uuid(),true),null)
      assert.deepEqual(await marks(next.id,false),[])
      const pick=await ok('register',{kind:'candidate',userRegionCode:'서울',userPlaceName:'빵집',category:'cafe',providerId:'99122',liveQuery:'서울 빵집'})
      assert.equal((await marks(pick.id,true)).length,1)
      console.log('venue bookmarks PASS')
    } finally {await db.exec('rollback')}
  }
  if(file==='20270218000000_revisit_timeline.sql' || file==='20270219000000_visit_album.sql' || file.endsWith('recent_footprint_reviews.sql')) {
    await db.exec('begin')
    try {
      await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
      await as(A)
      await ok('create',{name:'test'})
      const {code}=await ok('state')
      await as(B)
      await ok('join',{code})
      await as(A)
      const get=async id=>(await ok('detail',{id})).place
      const first=(await ok('register',{kind:'visited',userRegionCode:'서울',userPlaceName:'우리 카페',category:'cafe',
        providerId:'99121',liveQuery:'서울 우리 카페',date:'2024-02-29'})).id
      const next=(await ok('register',{kind:'visited',revisitId:first,version:(await get(first)).version,date:'2024-03-01'})).id
      const review=async(id,comment)=>ok('review',{id,version:(await get(id)).version,metrics:[],comment,tagIds:[],rating:4.5,reviewMode:'simple',reviewCategory:'cafe'})
      await review(first,'hidden')
      await addPhoto(A,next)
      const album=file.endsWith('visit_album.sql')
      if(album){
        const history=(await get(first)).visits
        assert.equal(history[0].photos[0].id,(await get(next)).photos[0].id)
        assert.equal(history[0].version,(await get(next)).version)
        assert.equal(history[0].photos[0].shareIncluded,false)
        assert.deepEqual(history[1].photos,[])
      }
      await review(next,'shared')
      await as(B)
      const row=await get(next)
      assert.equal(row.photos.length,0)
      if(album) assert.deepEqual((await get(first)).visits[0].photos,[])
      assert.equal(row.partnerReview.comment,'shared')
      assert.equal(row.average==null,true)
      assert.equal(row.visits[0].entries[0].comment,'shared')
      assert.equal(row.visits[1].entries.length,0)
      assert.equal((await get(first)).partnerReview,undefined)
      const list=(await ok('list',{kind:'visited'})).items
      assert.equal(list.find(p=>p.id===next).partnerPreview,'shared')
      assert.equal(list.find(p=>p.id===first).partnerPreview,'')
      if(file.endsWith('recent_footprint_reviews.sql')){
        const visible=list.find(p=>p.id===next),hidden=list.find(p=>p.id===first)
        assert.equal(visible.partnerRating,4.5)
        assert.ok(Date.parse(visible.partnerReviewAt))
        assert.equal(visible.myReviewAt,null)
        assert.equal(hidden.partnerRating,null)
        assert.equal(hidden.partnerReviewAt,null)
        assert.equal(visible.average,null)
        console.log('PASS readable review timestamps and optional ratings, hidden first review protected')
      }
      await review(next,'also shared')
      if(album){
        const photo=(await get(first)).visits[0].photos[0]
        assert.equal(photo.id,(await get(next)).photos[0].id)
        assert.equal(photo.mine,false)
        assert.equal('shareIncluded' in photo,false)
        console.log('PASS cross-visit album visibility, ownership and version')
      }
      assert.equal((await get(next)).average,4.5)
      await as(E)
      await fails('detail',{id:next},'not_found')
      console.log('PASS optional revisit timeline, first visit privacy, joint average and other couple isolation')
    } finally {await db.exec('rollback')}
  }
  if(file==='20270207000000_visits.sql') {
    const {verifyVisits} = await import('./visits.mjs')
    await verifyVisits(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),
      {db,A,B,E,as,ok,fails,ratings,addPhoto})
  }
  if(file==='20270206000000_authored_registration.sql') {
    // Rehearse the complete six-file upgrade on the previous production schema.
    // The normal migration loop subsequently runs once on the untouched fixture.
    await db.exec('begin')
    try {
      await as(A)
      await ok('create',{name:'test'})
      const {code}=await ok('state')
      await as(B)
      await ok('join',{code})
      await as(A)
      const {id}=await ok('register',{name:'기존 기록',address:'대구',category:'cafe',kind:'visited',date:'2024-03-02'})
      const path=await addPhoto(A,id)
      const detail=await ok('detail',{id})
      await ok('review',{id,version:detail.place.version,metrics:ratings(4),comment:'유지',tagIds:[detail.tags[0].id]})
      await db.exec('reset role')
      const snapshot=async()=>{
        const state={}
        for(const table of ['public.profiles','public.couples','public.places','public.couple_places','public.reviews','duribun.photos','storage.objects']){
          const rows=await db.query('select jsonb_strip_nulls(to_jsonb(t)) as item from '+table+' t')
          state[table]=rows.rows.map(({item})=>{
            if(table==='public.reviews') delete item.share_comment
            return JSON.stringify(item)
          }).sort()
        }
        return state
      }
      const before=await snapshot()
      const batch=readdirSync(base).filter(n=>n>=file && n<='20270211000000_couple_invitation.sql' && n.endsWith('.sql')).sort()
      assert.equal(batch.length,6)
      for(const name of batch) await db.exec(readFileSync(new URL(name,base),'utf8').replaceAll('\r\n','\n'))
      assert.deepEqual(await snapshot(),before)
      assert.equal((await sql('select count(*)::int n from duribun.social_post')).n,0)
      assert.equal((await sql('select bool_and(not share_comment) as hidden from public.reviews')).hidden,true)
      await as(E)
      await fails('detail',{id},'not_found')
      await as(B)
      assert.equal((await ok('detail',{id})).place.partnerReview,undefined)
      await as(A)
      const place=(await ok('detail',{id})).place
      assert.equal(place.myReview.comment,'유지')
      assert.equal(place.photos[0].path,path)
      assert.equal(place.date,'2024-03-02')
      console.log('PASS 06–11 transactional upgrade: original memberships, places, reviews, photos, private defaults and ownership')
    } finally { await db.exec('rollback') }
  }
  if(file==='20270212000000_independent_lookup.sql') {
    await db.exec('begin')
    try {
      await as(A)
      await ok('create',{name:'test'})
      const {code}=await ok('state')
      await as(B)
      await ok('join',{code})
      const input={kind:'visited',userPlaceName:'우리의 기록',userRegionCode:'서울',providerId:'98121',
        liveQuery:'두리 합정점',category:'pending',date:'2024-03-02',visitTime:'13:45'}
      await fails('register',input,'invalid')
      const old=await ok('register',{...input,providerId:'98120',liveQuery:'서울 우리의 기록'})
      const read=async id=>(await ok('detail',{id})).place
      const before=await read(old.id)
      await db.exec('reset role')
      const definition=async()=>sql("select pg_get_functiondef(oid) body, proacl::text acl from pg_proc where oid='duribun.register_authored(jsonb,uuid,uuid)'::regprocedure")
      const prior=await definition()
      const migration=readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n')
      await db.exec('savepoint previous_lookup')
      await db.exec(migration)
      assert.equal((await definition()).acl,prior.acl)
      await db.exec('rollback to previous_lookup')
      assert.deepEqual(await definition(),prior)
      await db.exec(migration)
      await as(B)
      assert.deepEqual(await read(old.id),before)
      for(const liveQuery of [undefined,null,42,'',' ',' 앞','뒤 ','가'.repeat(81)])
        await fails('register',{...input,liveQuery},'invalid')
      await fails('register',{...input,providerId:undefined,address:'서울'},'invalid')
      const saved=await ok('register',input)
      const pick=await ok('register',{kind:'candidate',userRegionCode:'서울',userPlaceName:'후보',category:'cafe',
        providerId:'98122',liveQuery:'가'.repeat(80)})
      await as(A)
      const item=await read(saved.id)
      for (const key of ['userRegionCode','userPlaceName','liveQuery','visitTime','date']) assert.equal(item[key],input[key])
      assert.equal(item.name,input.userPlaceName)
      assert.equal((await read(pick.id)).liveQuery,'가'.repeat(80))
      await as(E)
      await fails('detail',{id:saved.id},'not_found')
      console.log('PASS independent signed lookup storage contract, permissions, existing records and rollback')
    } finally { await db.exec('rollback') }
  }
  if(file==='20270206000000_authored_registration.sql') {
    const {verifyAuthoredRegistration} = await import('./authored-registration.mjs')
    await verifyAuthoredRegistration(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),
      {db,sql,A,B,C,E,as,ok,fails,ratings})
  }
  if(file==='20270118000000_travel_items.sql') {
    await verifyTravelItems(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'),{db,sql,A,B,E,as,ok,fails})
  }
  if(file==='20270116000000_place_changes.sql') {
    const migration=readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n')
    const definition=()=>sql(`select pg_get_functiondef(oid) body,proacl::text acl,prosecdef elevated
        from pg_proc where oid='duribun.browse(uuid,jsonb)'::regprocedure`)
    const before=await definition()
    await db.exec('begin')
    await db.exec(migration)
    const after=await definition()
    assert.equal(after.acl,before.acl)
    assert.equal(after.elevated,false)
    await assert.rejects(db.exec(migration),/Unexpected journal snapshot definition/)
    await db.exec('rollback')
    assert.deepEqual(await definition(),before)
    await db.exec('begin')
    await db.exec(migration)
    for (const restore of ['20270106000000_list_recorded_at.sql','20270115000000_place_snapshot.sql'])
        await db.exec(readFileSync(new URL(restore,base),'utf8').replaceAll('\r\n','\n'))
    assert.deepEqual(await definition(),before)
    await db.exec('rollback')
  }
  await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
  if(file==='20270202000000_pair_books.sql') {
    const {verifyPairBooks} = await import('./pair-books.mjs')
    await verifyPairBooks(db)
  }
  if(file==='20270205000000_pair_required_pet.sql'){
    const identity = await sql("select count(*)::int n from duribun.pet_owners where space=$1 and species is not null and length(pet_name)>0",[legacySpace])
    assert.equal(identity.n,2)
    await db.exec('begin')
    const joinedSpace = uuid()
    await sql("insert into couples(id,name,invite_code,friend_code) values($1,'pair','PTR123','PTR456')",[joinedSpace])
    await sql('insert into couple_members(couple_id,user_id) values($1,$2)',[joinedSpace,A])
    await sql('insert into couple_members(couple_id,user_id) values($1,$2)',[joinedSpace,B])
    assert.equal((await sql("select count(*)::int n from duribun.pet_owners where space=$1 and starter and species='hamster' and length(pet_name)>0",[joinedSpace])).n,2)
    await db.exec('rollback')
    await db.exec('begin')
    await sql("update duribun.pet_owners set species='cat',pet_name='별',halves=7 where space=$1 and actor=$2",[legacySpace,E])
    await sql("select duribun.seed_pair_pets($1)",[legacySpace])
    assert.deepEqual(await sql("select species,pet_name,halves from duribun.pet_owners where space=$1 and actor=$2",[legacySpace,E]),{species:'cat',pet_name:'별',halves:7})
    await as(E)
    await assert.rejects(sql("select duribun.seed_pair_pets(null)"),{code:'42501'})
    await db.exec('rollback')
    console.log('PASS required pet backfill, preserved selections and grants')
  }
  if (file==='20270204000000_pair_memory.sql') {
    const {verifyPairMemory} = await import('./pair-memory.mjs')
    await verifyPairMemory({db,sql,A,B,E,as,ok,ratings})
  }
}
{
    await db.exec('begin')
    await as(E)
    const existing = await ok('state')
    const reviewStyle=(me,other)=>({gender:null,tint:null,self:me<other?'blue':'pink',partner:me<other?'pink':'blue'})
    assert.deepEqual(existing.pair,{reviewStyle:reviewStyle(E,F),ready:true,guide:'skipped',startedOn:null,revision:0,pet:null,birthDays:{self:null,partner:null}})
    await ok('pairSettings',{coupleId:legacySpace,revision:0,name:'',startedOn:'2024-02-29'})
    assert.equal((await ok('state')).name,'old')
    await as(A)
    await ok('create')
    const pending=await ok('state')
    assert.equal(pending.pair,undefined)
    await fails('pairSettings',{coupleId:pending.coupleId,revision:0},'forbidden')
    await ok('cancelInvite',{coupleId:pending.coupleId})
    await ok('create')
    const {coupleId,code}=await ok('state')
    await as(B)
    await ok('join',{code})
    const first=await ok('state')
    assert.equal(first.name,'')
    assert.deepEqual(first.pair,{reviewStyle:reviewStyle(B,A),ready:false,guide:'new',startedOn:null,revision:0,pet:null,birthDays:{self:null,partner:null}})
    const initial={coupleId,revision:0}
    await fails('pairSettings',{...initial,coupleId:legacySpace},'forbidden')
    await fails('pairSettings',{revision:0},'forbidden')
    await fails('pairSettings',{coupleId},'invalid')
    await fails('pairSettings',{...initial,name:'x'.repeat(21)},'invalid')
    const today=(await sql("select (clock_timestamp() at time zone 'Asia/Seoul')::date::text d")).d
    for(const startedOn of ['2023-02-29','2025-1-01','9999-01-01',0,'']) {
        await fails('pairSettings',{...initial,startedOn},'invalid')
    }
    await ok('pairSettings',{...initial,name:'',startedOn:null})
    assert.equal((await ok('state')).pair.ready,true)
    await as(A)
    await fails('pairSettings',{...initial,name:'stale'},'conflict')
    await ok('pairSettings',{coupleId,revision:1,name:' our ',startedOn:today})
    await fails('guide',{coupleId,guide:'new'},'invalid')
    await ok('guide',{coupleId,guide:'skipped'})
    await ok('guide',{coupleId,guide:'done'})
    assert.equal((await ok('state')).pair.guide,'done')
    await as(B)
    assert.equal((await ok('state')).name,'our')
    assert.deepEqual((await ok('state')).pair,{reviewStyle:reviewStyle(B,A),ready:true,guide:'new',startedOn:today,revision:2,pet:null,birthDays:{self:null,partner:null}})
    const offer={coupleId,revision:2,name:'두리',species:'cat',requestId:uuid()}
    await fails('acceptPet',offer,'conflict')
    await fails('proposePet',{...offer,name:' '.repeat(8)},'invalid')
    await fails('proposePet',{...offer,name:'가'.repeat(11)},'invalid')
    await fails('proposePet',{...offer,species:'other'},'invalid')
    await ok('proposePet',offer)
    await ok('proposePet',offer)
    await fails('acceptPet',{coupleId,revision:3},'conflict')
    await as(A)
    assert.deepEqual((await ok('state')).pair.pet,{name:'두리',species:'cat',mine:false,accepted:false})
    await fails('acceptPet',{coupleId,revision:2},'conflict')
    await ok('proposePet',{coupleId,revision:3,species:'mochi',name:'모찌'})
    await as(B)
    await fails('acceptPet',{coupleId,revision:3},'conflict')
    await ok('acceptPet',{coupleId,revision:4})
    await fails('acceptPet',{coupleId,revision:5},'conflict')
    await as(A)
    await fails('proposePet',{coupleId,revision:5,name:'두리',species:'dog'},'conflict')
    await ok('pairSettings',{coupleId,revision:5,startedOn:null})
    const finalState=await ok('state')
    assert.deepEqual(finalState.pair.pet,{name:'모찌',species:'mochi',mine:true,accepted:true})
    assert.equal(finalState.pair.startedOn,null)
    assert.equal(finalState.name,'our')
    await as(E)
    await fails('acceptPet',{coupleId,revision:6},'forbidden')
    await as(C)
    await fails('guide',{coupleId,guide:'done'},'forbidden')
    await db.exec('reset role')
    const signals=await db.query('select event,payload,private from realtime.messages where topic=$1',['journal:'+coupleId])
    // Only create + join + 6 committed shared changes. No private guide choice.
    assert.equal(signals.rows.length,8)
    assert.equal(new Set(signals.rows.map(row=>row.payload.delivery)).size,8)
    for (const {event,payload,private:privateOnly} of signals.rows) {
        const {delivery,...legacy}=payload
        if (delivery) assert.match(delivery,/^[0-9a-f]{64}$/)
        assert.deepEqual({event,legacy,privateOnly},{event:'changed',legacy:{kind:'state'},privateOnly:true})
    }
    await as(A)
    await ok('disconnect',{coupleId})
    await as(B)
    assert.equal((await ok('state')).pair,undefined)
    await fails('pairSettings',{coupleId,revision:6},'locked')
    await ok('restore',{coupleId})
    assert.equal((await ok('state')).pair.pet.accepted,true)
    await db.exec('reset role')
    await sql('delete from couples where id=$1',[coupleId])
    for(const table of ['pair_settings','guide_progress']) {
        assert.equal((await sql('select count(*)::int n from duribun.'+table+' where space=$1',[coupleId])).n,0)
    }
    await db.exec('rollback')
    await as(A)
    await assert.rejects(sql('select * from duribun.pair_settings'),{code:'42501'})
    await assert.rejects(sql('select * from duribun.guide_progress'),{code:'42501'})
    await assert.rejects(sql('select duribun.pair_state($1)',[legacySpace]),{code:'42501'})
    await db.exec('reset role')
    console.log('PASS pair onboarding rollback, private guide, dates, stale proposal, mutual acceptance and signals')
}
assert.equal((await sql("select count(*)::int n from couple_places where is_public")).n,0)
await as(E)
assert.equal((await ok('list',{kind:'legacy'})).total,1)
const oldRecord=(await ok('detail',{id:records[1]})).place
assert.equal(oldRecord.date,null)
assert.equal(oldRecord.myReview.metrics[0].score,4)
assert.ok(oldRecord.photos.every(p=>p.mine))
assert.ok(oldRecord.photos.every(p=>p.shareIncluded===false))
assert.equal(oldRecord.photos.length,11)
assert.ok(oldRecord.photos.every(p=>p.category==='place'))
assert.ok((await ok('detail',{id:records[2]})).place.myReview.incomplete)
const oldTotal=await ok('detail',{id:oldVisit})
assert.equal(oldTotal.place.liveQuery,null)
assert.equal(oldTotal.place.providerId,'1')
assert.equal(oldTotal.place.latitude,null)
assert.equal(oldTotal.place.longitude,null)
assert.deepEqual(oldTotal.place.myReview.metrics,[])
assert.equal(oldTotal.place.myReview.rating,3.5)
await addPhoto(E,oldVisit)
await ok('review',{id:oldVisit,version:oldTotal.place.version,comment:'new',metrics:ratings(5),tagIds:[oldTotal.tags[0].id]})
assert.equal((await ok('detail',{id:oldVisit})).place.myReview.previousRating,3.5)
await as(F)
assert.ok(!(await ok('detail',{id:records[1]})).place.partnerReview)
assert.equal((await ok('detail',{id:records[1]})).place.photos.length,0)
await fails('photo',{path:'old/1'},'not_found')
assert.ok(!(await ok('detail',{id:records[2]})).place.partnerRated)
assert.equal((await sql("select count(*)::int n from storage.objects")).n,0)
await as(A)
await ok('create',{name:'test'})
const {code,coupleId}=await ok('state')
await fails('join',{code},'self_code')
await as(B)
await ok('join',{code:' '+code.toLowerCase()+' '})
await as(C)
await fails('join',{code},'full')
await ok('create',{name:'other'})
const other=await ok('state')
await ok('cancelInvite',{coupleId:other.coupleId})
await fails('join',{code:other.code},'not_found')
await ok('create',{name:'other'})
const second=await ok('state')
await as(D)
await ok('join',{code:second.code})
await as(A)
await fails('cancelInvite',{coupleId},'connected')
const input={userName:'test',userAddress:'서울 종로구',providerId:'42',category:'cafe',kind:'candidate'}
await fails('register',{...input,userName:undefined,name:'search result'},'invalid')
const pin={latitude:35.16,longitude:129.06}
const direct={name:'기록',address:'부산',category:'restaurant',kind:'visited'}
// Public.v2 and the RLS authorization probes run as authenticated, with
// separate client identities. An unrelated permissive policy must not leak.
const topic='journal:'+coupleId
const watch=channel=>sql("select set_config('realtime.topic',$1,false)",[channel])
const signals=async ()=>(await db.query(
    'select event,payload,private from realtime.messages where topic=$1',[topic])).rows
await watch(topic)
assert.equal((await signals()).length,2) // create, join
await as(C)
assert.equal((await signals()).length,0)
await watch('journal:'+second.coupleId)
assert.equal((await signals()).length,0)
await db.exec('reset role;set role anon')
await watch(topic)
assert.equal((await signals()).length,0)
await as(B)
await assert.rejects(sql("select realtime.send('{}','changed',$1,true)",[topic]),{code:'42501'})
await assert.rejects(sql("insert into realtime.messages(topic,extension) values($1,'broadcast')",[topic]),{code:'42501'})
await assert.rejects(sql("select duribun.broadcast_journal()"),{code:'42501'})
assert.equal((await db.query('delete from realtime.messages where topic=$1',[topic])).rowCount,0)
await as(A)
await db.exec('begin')
await db.exec('reset role')
await sql("insert into realtime.messages(topic,extension) values($1,'presence')",[topic])
await as(A)
const expectSignals=async expected=>{
    const actual=await signals()
    for(const message of actual) {
        assert.equal(message.event,'changed')
        assert.equal(message.private,true)
    }
    const canonical=rows=>rows.map(row=>JSON.stringify([row.kind,row.id??null,Object.keys(row).sort()])).sort()
    assert.equal(actual.filter(row=>row.payload.delivery===undefined).length,1)
    assert.equal(new Set(actual.map(row=>row.payload.delivery)).size,actual.length)
    assert.deepEqual(canonical(actual.map(({payload:{delivery,...legacy}})=>{
        if(delivery!==undefined) assert.match(delivery,/^[0-9a-f]{64}$/)
        return legacy
    })),canonical(expected))
}
const stateSignal={kind:'state'}
const expected=[stateSignal,stateSignal]
await expectSignals(expected)
await ok('profile',{displayName:'fixture changed'})
expected.push(stateSignal)
const newPick={...direct,category:'cafe',kind:'candidate',requestId:uuid()}
const picked=await ok('register',newPick)
const target=picked.id
await ok('register',newPick)
expected.push({kind:'picks',id:target})
await as(B)
await ok('interest',{id:target,value:true})
expected.push({kind:'picks',id:target})
await expectSignals(expected)
const open=()=>ok('detail',{id:target})
await ok('visit',{id:target,version:(await open()).place.version})
expected.push({kind:'places',id:target})
await addPhoto(B,target)
expected.push({kind:'places',id:target})
const beforeReview=await open()
const submit={id:target,version:beforeReview.place.version,tagIds:[beforeReview.tags[0].id],metrics:ratings(4)}
await fails('review',{...submit,comment:''},'invalid')
await expectSignals(expected)
await ok('review',{...submit,comment:'private'})
expected.push({kind:'reviews',id:target})
await as(A)
assert.equal((await open()).place.partnerReview,undefined)
await expectSignals(expected)
await ok('disconnect',{coupleId})
expected.push(stateSignal)
await as(B)
await fails('detail',{id:target},'locked')
await expectSignals(expected)
await ok('restore',{coupleId})
expected.push(stateSignal)
await expectSignals(expected)
await db.exec("set local test.realtime_down='on'")
await ok('updatePlace',{id:target,version:(await open()).place.version,memo:'saved offline'})
assert.equal((await open()).place.memo,'saved offline')
await expectSignals(expected)
await db.exec('rollback')
await expectSignals([stateSignal,stateSignal])
await watch('')
assert.equal((await signals()).length,0)
console.log('PASS private broadcast membership, read-only channel, payloads, replay, rollback and outage')
// Temporary fixtures do not change the pagination and photo counts below.
await db.exec('begin')
const live={...input,providerId:'4001',userName:'카카오맵 장소',userAddress:'미상',liveQuery:'우리 검색어'}
for(const patch of [
    {pin},{providerId:''},{providerId:'not an ID'},{providerId:null},{userName:'외부 상호'},
    {userAddress:'외부 주소'},{liveQuery:null},{liveQuery:' '},{liveQuery:1},{liveQuery:'가'.repeat(81)},
]) await fails('register',{...live,...patch},'invalid')
await fails('register',{...direct,liveQuery:'다른 주소'},'invalid')
await fails('register',{...direct,liveQuery:direct.address,pin},'invalid')
await fails('register',{...direct,liveQuery:'가'.repeat(151),address:'가'.repeat(151)},'invalid')
const queryRequest=uuid()
const liveResult=await ok('register',{...live,requestId:queryRequest,providerUrl:'https://example.invalid',
    name:'외부 상호',address:'외부 주소',categoryHint:'외부 분류',latitude:35,longitude:129})
assert.equal(liveResult.liveQuery,undefined)
assert.deepEqual((await ok('receipt',{requestId:queryRequest})).result,liveResult)
assert.deepEqual(await ok('register',{...live,requestId:queryRequest}),liveResult)
const liveId=liveResult.id
const liveCard=async()=> (await ok('detail',{id:liveId})).place
assert.equal((await liveCard()).name,live.userName)
assert.equal((await liveCard()).address,live.userAddress)
assert.equal((await liveCard()).latitude,null)
assert.equal((await liveCard()).providerId,live.providerId)
assert.equal((await liveCard()).liveQuery,live.liveQuery)
assert.equal((await ok('list',{kind:'candidate'})).items[0].liveQuery,live.liveQuery)
assert.equal((await ok('match',{providerIds:[live.providerId]})).matches[0].liveQuery,undefined)
await fails('updatePlace',{id:liveId,version:(await liveCard()).version,pin},'invalid')
await fails('updatePlace',{id:liveId,version:(await liveCard()).version,liveQuery:'변경'},'invalid')
const manualId=(await ok('register',{...direct,liveQuery:direct.address})).id
const manualCard=(await ok('detail',{id:manualId})).place
assert.equal(manualCard.providerId,null)
assert.equal(manualCard.liveQuery,direct.address)
assert.equal(manualCard.name,direct.name)
await as(B)
assert.equal((await ok('register',{...live,liveQuery:'상대의 다른 검색어'})).id,liveId)
assert.equal((await liveCard()).liveQuery,live.liveQuery)
await ok('visit',{id:liveId,version:(await liveCard()).version})
await ok('undo',{id:liveId,version:(await liveCard()).version})
await ok('disconnect',{coupleId})
await fails('detail',{id:liveId},'locked')
await ok('restore',{coupleId})
assert.equal((await liveCard()).liveQuery,live.liveQuery)
const savedPin=(await ok('register',{...input,providerId:'4002',pin})).id
assert.equal((await ok('register',{...live,providerId:'4002'})).id,savedPin)
const stillLegacy=(await ok('detail',{id:savedPin})).place
assert.equal(stillLegacy.liveQuery,null)
assert.equal(stillLegacy.latitude,pin.latitude)
assert.equal(stillLegacy.name,input.userName)
await as(C)
await fails('detail',{id:liveId},'not_found')
const otherLive=(await ok('register',{...live,liveQuery:'다른 커플'})).id
assert.notEqual(otherLive,liveId)
assert.equal((await ok('detail',{id:otherLive})).place.liveQuery,'다른 커플')
await db.exec('reset role')
assert.equal((await sql("select count(*)::int n from places where provider_place_id='4001' and name='4001' and place_url is null and address is null and latitude is null and longitude is null and provider_category_name is null")).n,1)
await as(A)
await ok('disconnect',{coupleId})
await db.exec("reset role; update couples set delete_after=now() where status='disconnect_pending';select v2_cleanup()")
assert.equal((await sql('select count(*)::int n from couple_places where id in ($1,$2)',[liveId,manualId])).n,0)
assert.equal((await sql('select live_query from couple_places where id=$1',[otherLive])).live_query,'다른 커플')
await db.exec('rollback')
await assert.rejects(sql('select live_query from public.couple_places'))
await assert.rejects(sql('select * from duribun.cards'))
console.log('PASS live query rollback, private inputs, registration, duplicate, pin rejection, lifecycle and isolation')
// All of these cases run on the in-memory database. Repeated writes from
// the same version simulate the order imposed by public.v2's couple lock.
await db.exec('reset role')
await assert.rejects(sql("insert into places(provider,name) values('manual','missing category')"),{code:'23514'})
await assert.rejects(sql("insert into places(provider,provider_place_id,name) values('kakao','8199','not an ID')"),{code:'23514'})
await assert.rejects(sql("insert into places(provider,provider_place_id,name,place_url) values('kakao','8199','8199','url')"),{code:'23514'})
await as(A)
await assert.rejects(sql('select pending_category from public.couple_places'))
await assert.rejects(sql("select duribun.metric_category('[]')"))
await db.exec('begin')
const defer={...live,category:undefined,providerId:'8101',autoCategory:true}
for(const patch of [
    {autoCategory:false},{autoCategory:'true'},{category:null},{category:'cafe'},
    {providerId:undefined},{providerId:' 123'},{userAddress:'거리'},{userName:'상호'},
    {liveQuery:undefined},{liveQuery:''},{pin},{kind:'other'},{memo:'x'.repeat(201)},
    {kind:'visited',date:'2999-01-01'},{kind:'visited',date:'2024-02-30'},
]) await fails('register',{...defer,...patch},'invalid')
await fails('register',{...direct,liveQuery:direct.address,category:undefined,autoCategory:true},'invalid')
await fails('register',{...direct,category:undefined},'invalid')
const again={...defer,providerId:'8104'}
const deletedPick=await ok('register',again)
await ok('interest',{id:deletedPick.id,value:false,confirmed:true})
const replacedPick=await ok('register',again)
assert.notEqual(deletedPick.id,replacedPick.id)
await fails('detail',{id:deletedPick.id},'not_found')
assert.equal((await ok('detail',{id:replacedPick.id})).place.autoCategory,true)
const pendingToken=uuid()
const request={...defer,requestId:pendingToken,categoryHint:'외부 분류',providerUrl:'https://example.invalid'}
const firstPick=await ok('register',request)
assert.deepEqual(await ok('register',request),firstPick)
assert.deepEqual((await ok('receipt',{requestId:pendingToken})).result,firstPick)
const pendingId=firstPick.id
const pendingDetails=async()=>ok('detail',{id:pendingId})
const awaiting=async()=>{
    const {place}=await pendingDetails()
    assert.equal(place.autoCategory,true)
    assert.equal(place.category,null)
    assert.equal(place.myReview,undefined)
    return place
}
assert.equal((await awaiting()).kind,'candidate')
const autoItem=(await ok('list',{kind:'candidate'})).items.find(p=>p.id===pendingId)
assert.equal(autoItem.hasPickSource,false)
assert.equal(autoItem.autoCategory,true)
assert.equal(autoItem.category,null)
await db.exec('reset role')
const shared=async()=>sql('select category,provider_category_name,place_url from places where provider_place_id=$1',[defer.providerId])
assert.deepEqual(await shared(),{category:null,provider_category_name:null,place_url:null})
assert.equal((await sql('select journal_category from couple_places where id=$1',[pendingId])).journal_category,null)
await as(B)
// A duplicate pick never relabels a pending place or overwrites its query.
assert.equal((await ok('register',{...live,providerId:defer.providerId,liveQuery:'다른 검색어'})).id,pendingId)
assert.equal((await awaiting()).liveQuery,defer.liveQuery)
await ok('visit',{id:pendingId,version:(await awaiting()).version,date:null})
assert.equal((await awaiting()).date,null)
await fails('updatePlace',{id:pendingId,version:(await awaiting()).version,memo:'test',autoCategory:true},'invalid')
await as(C)
await fails('detail',{id:pendingId},'not_found')
await fails('review',{id:pendingId,version:1,metrics:ratings(4)},'not_found')
// Same ID, different couple, independent manual rubric on a NULL shared row.
const manualPick=await ok('register',{...live,providerId:defer.providerId,category:'activity'})
const chosen=async()=> (await ok('detail',{id:manualPick.id})).place
assert.equal((await chosen()).category,'activity')
assert.equal((await chosen()).autoCategory,undefined)
assert.equal((await ok('register',defer)).id,manualPick.id)
assert.equal((await chosen()).category,'activity')
await as(A)
const categoryTag=async cat=>(await pendingDetails()).tags.find(t=>t.category===cat&&t.label==='분위기').id
const cafeTag=await categoryTag('cafe'),mealTag=await categoryTag('restaurant')
assert.notEqual(cafeTag,mealTag)
const mealRatings=ratings(4,['맛','분위기','가성비','만족도'])
const post={id:pendingId,version:(await awaiting()).version,metrics:ratings(4),tagIds:[cafeTag],comment:'nice'}
assert.deepEqual((await awaiting()).photos,[])
const xpBeforeReviews=(await ok('state')).growth.xp
for(const patch of [
    {metrics:ratings(4.25)},{metrics:ratings(4,['맛','만족도','만족도','가성비'])},
    {metrics:[]},{metrics:null},{metrics:ratings(3,['만족도'])},{tagIds:[mealTag]},
    {comment:''},{tagIds:[]},{photoCategories:null},{photoCategories:[]},{photoConsents:null},
    {photoCategories:{[uuid()]:'place'}},{photoConsents:{[uuid()]:true}},
]){
    await fails('review',{...post,...patch},'invalid')
    assert.equal((await awaiting()).version,post.version)
}
await ok('review',{...post,metrics:[...post.metrics].reverse()})
const fixedPlace=(await pendingDetails()).place
assert.equal(fixedPlace.category,'cafe')
assert.equal(fixedPlace.autoCategory,undefined)
const committedCard=(await ok('list',{kind:'visited',category:'cafe'})).items.find(p=>p.id===pendingId)
assert.equal(committedCard.category,'cafe')
assert.equal(committedCard.autoCategory,undefined)
assert.equal(fixedPlace.version,post.version+1)
assert.deepEqual(fixedPlace.myReview.metrics,post.metrics)
assert.equal(fixedPlace.canUndo,false)
assert.equal((await ok('state')).growth.xp,xpBeforeReviews)
assert.equal((await pendingDetails()).tags.some(t=>t.id===mealTag),false)
await as(B)
assert.equal((await pendingDetails()).place.partnerReview,undefined)
assert.equal((await pendingDetails()).place.category,'cafe')
await fails('review',{...post,metrics:mealRatings,tagIds:[mealTag]},'conflict')
const secondPost={...post,comment:'also nice',photoCategories:{},photoConsents:{},requestId:uuid()}
await ok('review',secondPost)
await ok('review',secondPost)
const opened=(await pendingDetails()).place
assert.equal(opened.partnerReview.comment,'nice')
assert.deepEqual(opened.photos,[])
assert.equal(opened.average,4)
assert.equal(opened.version,fixedPlace.version+1)
await ok('review',{...post,version:opened.version,metrics:ratings(5),comment:'edited'})
await fails('review',{...post,version:opened.version},'conflict')
assert.equal((await ok('state')).growth.xp,xpBeforeReviews+4)
await as(A)
const edited=(await pendingDetails()).place
assert.equal(edited.partnerReview.comment,'edited')
assert.equal(edited.partnerReview.edited,true)
assert.equal(edited.average,4.5)
assert.deepEqual(edited.photos,[])
await as(C)
await fails('review',{...post,version:edited.version},'not_found')
assert.equal((await chosen()).category,'activity')
await db.exec('reset role')
assert.equal((await shared()).category,null)
assert.equal((await sql('select journal_category from couple_places where id=$1',[pendingId])).journal_category,'cafe')
await as(A)
// Test both four-question rubrics, including a source another couple
// previously registered with a different category.
for(const [category,metrics] of [['restaurant',mealRatings],['activity',ratings(5,['재미','접근성','가성비','만족도'])]]){
    const providerId=category==='restaurant'?'8102':'8103'
    await as(C)
    await ok('register',{...live,providerId})
    await as(A)
    const entry=await ok('register',{...defer,providerId,kind:'visited',date:null})
    const view=async()=>ok('detail',{id:entry.id})
    assert.equal((await view()).place.category,null)
    assert.equal((await view()).place.date,null)
    await addPhoto(A,entry.id)
    const {place,tags}=await view()
    const submission={id:entry.id,version:place.version,comment:'rating',metrics,tagIds:[tags.find(t=>t.category===category).id]}
    if(category==='restaurant') {
        await fails('review',{...submission,metrics:ratings(4,['맛','청결도','가성비','만족도'])},'invalid')
        assert.equal((await view()).place.category,null)
    }
    await ok('review',submission)
    assert.equal((await view()).place.category,category)
    assert.deepEqual((await view()).place.myReview.metrics,metrics)
    await ok('deleteReview',{id:entry.id,version:(await view()).place.version})
    assert.equal((await view()).place.category,category)
}
await db.exec('rollback')
await as(A)
console.log('PASS photo-free reviews, edits, validation, replay, joint XP, rollback and competing first rubrics')
await fails('register',{...direct,date:'2026-02-29'},'invalid')
await fails('register',{...direct,date:'2999-01-01'},'invalid')
await fails('register',{...direct,memo:'a'.repeat(201)},'invalid')
for(const invalid of [{latitude:37},{latitude:0,longitude:0},{...pin,latitude:'35.1'},[]]){
    await fails('register',{...direct,pin:invalid},'invalid')
}
const undated={...direct,pin,date:null,memo:'창가'}
const unknown=(await ok('register',undated)).id
const read=async id=>(await ok('detail',{id})).place
assert.equal((await read(unknown)).kind,'visited')
assert.equal((await read(unknown)).date,null)
assert.equal((await read(unknown)).latitude,pin.latitude)
assert.equal((await read(unknown)).memo,'창가')
const update={id:unknown,version:(await read(unknown)).version}
await fails('updatePlace',{...update,date:'2999-01-01'},'invalid')
await ok('updatePlace',{...update,date:'2024-02-29',memo:'수정'})
await fails('updatePlace',{...update,pin:null},'conflict')
assert.equal((await read(unknown)).date,'2024-02-29')
await as(C)
await fails('updatePlace',{...update,pin:null},'not_found')
await as(B)
await ok('updatePlace',{id:unknown,version:(await read(unknown)).version,pin:null,date:null})
assert.equal((await read(unknown)).longitude,null)
assert.equal((await read(unknown)).memo,'수정')
const defaultDay=(await ok('register',direct)).id
const today=(await sql("select (clock_timestamp() at time zone 'Asia/Seoul')::date::text as day")).day
assert.equal((await read(defaultDay)).date,today)
assert.deepEqual((await ok('list',{kind:'visited'})).items.map(x=>x.id),[defaultDay,unknown])
await ok('undo',{id:defaultDay,version:(await read(defaultDay)).version})
await ok('undo',{id:unknown,version:(await read(unknown)).version})
await fails('detail',{id:unknown},'not_found')
await as(A)
const pick=(await ok('register',{...input,providerId:'43',latitude:37,longitude:127,
    address:'ignored',roadAddress:'ignored',name:'ignored',categoryHint:'ignored'})).id
assert.equal((await read(pick)).latitude,null)
assert.equal((await read(pick)).address,input.userAddress)
await fails('updatePlace',{id:pick,version:(await read(pick)).version,date:null},'invalid')
const cover=await addPhoto(A,pick)
await as(C)
await fails('photo',{path:cover},'not_found')
await as(B)
await ok('photo',{path:cover})
assert.equal((await read(pick)).thumbnail,cover)
await ok('visit',{id:pick,version:(await read(pick)).version})
assert.equal((await read(pick)).date,today)
assert.equal((await read(pick)).thumbnail,null)
await fails('photo',{path:cover},'not_found')
assert.ok((await read(pick)).canUndo)
await ok('undo',{id:pick,version:(await read(pick)).version})
await ok('photo',{path:cover})
await as(A)
await ok('interest',{id:pick,value:false,confirmed:true})
await fails('photo',{path:cover},'not_found')
await db.exec('reset role')
assert.equal((await sql("select count(*)::int n from places where provider_place_id='43' and address is null and road_address is null and latitude is null and longitude is null and provider_category_name is null")).n,1)
await sql("update couple_places set removed_at=now()-interval '6 minutes' where id=$1",[pick])
assert.ok((await sql("select v2_cleanup() as result")).result.paths.includes(cover))
await as(A)
const {id}=await ok('register',input)
const detail=async()=> (await ok('detail',{id})).place
await fails('interest',{id,value:false},'confirm_removal')
await ok('interest',{id,value:false,confirmed:true})
await fails('visit',{id,version:1,date:'2024-01-01'},'not_found')
await as(B)
await ok('interest',{id,value:true})
assert.equal((await detail()).partner,false)
await as(A)
await ok('interest',{id,value:true})
await as(B)
await ok('interest',{id,value:true})
assert.equal((await ok('list',{kind:'candidate',filter:'both'})).total,1)
assert.equal((await ok('match',{providerIds:['42']})).matches[0].id,id)
await fails('register',{...input,kind:'visited',date:'2024-01-01'},'existing_candidate')
await fails('register',{...input,kind:'visited',date:null},'existing_candidate')
const visit={id,date:'2024-01-01',version:(await detail()).version}
await fails('visit',{...visit,date:'2999-01-01'},'invalid')
await ok('visit',visit)
await fails('visit',visit,'conflict')
await ok('undo',{id,version:(await detail()).version})
assert.ok((await detail()).partner)
await ok('visit',{...visit,version:(await detail()).version})
await as(C)
await fails('detail',{id},'not_found')
const otherId=(await ok('register',{...input,userName:'다른 별명',category:'activity'})).id
assert.notEqual(otherId,id)
assert.equal((await ok('detail',{id:otherId})).place.name,'다른 별명')
await as(A)
assert.equal((await detail()).name,'test')
const tag=(await ok('detail',{id})).tags[0].id
const review={requestId:uuid(),id,version:(await detail()).version,metrics:ratings(4.5),rating:1,tagIds:[tag],comment:'private'}
await db.exec('reset role; set role anon')
await assert.rejects(rpc('review',review),{code:'42501'})
await as(A)
const pathA=await addPhoto(A,id)
const first=(await detail()).photos[0]
assert.equal(first.category,'private')
assert.equal(first.shareIncluded,false)
review.photoCategories={[first.id]:'place'}
for(const changes of [
  {metrics:undefined},{metrics:[]},{metrics:ratings(4.25)},{metrics:ratings(0)},{metrics:ratings(5.5)},
  {metrics:ratings(4).fill({label:'분위기',score:4})},{metrics:mealRatings},
  {tagIds:[]},{tagIds:[tag,tag]},{comment:' '},{comment:'가'.repeat(301)},{comment:'two\twords'},
  {photoCategories:{[uuid()]:'place'}},{photoCategories:{[first.id]:'public'}},
  {photoConsents:{[uuid()]:true}},{photoConsents:{[first.id]:'true'}},
  {photoConsents:null},{photoConsents:[]},{photoConsents:{[first.id]:null}},
  {photoConsents:{[first.id]:true},comment:''},
]) await fails('review',{...review,...changes},'invalid')
assert.equal((await detail()).photos[0].shareIncluded,false)
await db.exec('begin')
await ok('review',review)
assert.equal((await detail()).photos[0].shareIncluded,false)
await db.exec('rollback')
review.photoConsents={[first.id]:true}
await ok('review',review)
await ok('review',review)
assert.equal((await detail()).photos[0].shareIncluded,true)
await db.exec('begin')
await addPhoto(A,id)
const secondPhoto=(await detail()).photos.find(p=>p.id!==first.id)
assert.equal(secondPhoto.shareIncluded,false)
const revised={...review,requestId:uuid(),version:(await detail()).version,
    photoConsents:{[first.id]:false,[secondPhoto.id]:true}}
await ok('review',revised)
await ok('review',review)
await fails('review',{...review,requestId:uuid()},'conflict')
await ok('review',{...revised,requestId:uuid(),version:(await detail()).version,photoConsents:undefined})
const updated=(await detail()).photos
assert.equal(updated.find(p=>p.id===first.id).shareIncluded,false)
assert.equal(updated.find(p=>p.id===secondPhoto.id).shareIncluded,true)
await ok('deleteReview',{id,version:(await detail()).version})
assert.ok((await detail()).photos.every(p=>p.shareIncluded===false))
await db.exec('rollback')
assert.equal((await detail()).myReview.rating,4.5)
assert.deepEqual((await detail()).myReview.metrics,review.metrics)
assert.equal((await detail()).photos[0].category,'place')
assert.ok((await ok('receipt',{requestId:review.requestId})).result.ok)
await as(B)
assert.ok((await detail()).partnerRated)
assert.ok(!(await detail()).partnerReview)
assert.ok(!(await detail()).average)
assert.equal((await detail()).photos.length,0)
const hidden=(await ok('list',{kind:'visited'})).items[0]
const privateSubset=await ok('list',{kind:'visited',snapshot:true,changedIds:[hidden.id]})
assert.deepEqual(privateSubset.items,[hidden])
assert.equal(privateSubset.versions[privateSubset.order.indexOf(hidden.id)],hidden.version)
await assert.rejects(sql("select duribun.browse($1,'{}'::jsonb)",[coupleId]))
assert.equal(hidden.thumbnail,null)
assert.equal(hidden.partnerRating,null)
assert.equal(hidden.partnerPreview,'')
assert.ok(!JSON.stringify(hidden).includes('private'))
await fails('photo',{path:pathA},'not_found')
await assert.rejects(sql('select * from reviews'))
await assert.rejects(sql('select * from duribun.visible_photos'))
await assert.rejects(sql('select * from duribun.entries'))
await assert.rejects(sql('select * from friend_couple_place_summaries'))
await assert.rejects(sql('select public.v2_cleanup()'))
await addPhoto(B,id)
const outsideRevision=async()=> {
    const missed=await ok('list',{kind:'visited',snapshot:true,changedIds:[uuid()]})
    assert.deepEqual(missed.items,[])
    assert.equal(missed.versions.length,missed.order.length)
    return missed.versions[missed.order.indexOf(id)]
}
assert.equal(await outsideRevision(),hidden.version+1)
const partnerReview={id,version:review.version,metrics:ratings(5),tagIds:[tag],comment:'좋아요'}
await fails('review',{...partnerReview,photoCategories:{[first.id]:'private'}},'invalid')
await fails('review',{...partnerReview,photoConsents:{[first.id]:false}},'invalid')
await ok('review',partnerReview)
assert.equal('shareIncluded' in (await detail()).photos.find(p=>p.id===first.id),false)
await fails('review',{...partnerReview,version:(await detail()).version,photoConsents:{[first.id]:true}},'invalid')
console.log('PASS per-photo consent, owner isolation, withdrawal, rollback, old clients and request replay')
await fails('review',{id,version:review.version,rating:2},'conflict')
assert.equal((await detail()).average,4.8)
assert.equal((await detail()).commonTags.length,1)
await ok('photo',{path:pathA})
const shown=(await ok('list',{kind:'visited'})).items[0]
assert.equal(shown.average,4.8)
assert.equal(shown.partnerRating,4.5)
assert.equal(shown.partnerPreview,'private')
assert.equal(await outsideRevision(),shown.version)
await db.exec('begin')
await as(A)
await ok('deleteReview',{id,version:shown.version})
await as(B)
assert.equal(await outsideRevision(),shown.version+1)
const withdrawn=(await ok('list',{kind:'visited',snapshot:true,changedIds:[id]})).items[0]
assert.equal(withdrawn.partnerPreview,'')
assert.equal(withdrawn.partnerRating,null)
assert.notEqual(withdrawn.thumbnail,pathA)
await fails('photo',{path:pathA},'not_found')
await db.exec('rollback')
// Removing my last photo keeps both reviews, the partner's photo preference,
// and the award. The file is no longer readable and is queued exactly once.
await db.exec('begin')
const beforeDelete=await detail()
const last=beforeDelete.photos.find(p=>p.mine)
const removal={id,photoId:last.id,requestId:uuid()}
const xpBeforeDelete=(await ok('state')).growth.xp
await as(C)
await fails('deletePhoto',removal,'not_found')
await as(A)
await fails('deletePhoto',removal,'not_found')
await as(B)
await ok('deletePhoto',removal)
await ok('deletePhoto',removal)
await fails('photo',{path:last.path},'not_found')
const afterDelete=await detail()
assert.equal(afterDelete.version,beforeDelete.version+1)
assert.equal(await outsideRevision(),afterDelete.version)
assert.deepEqual(afterDelete.myReview,beforeDelete.myReview)
assert.deepEqual(afterDelete.partnerReview,beforeDelete.partnerReview)
assert.equal(afterDelete.average,4.8)
assert.deepEqual(afterDelete.photos,beforeDelete.photos.filter(p=>!p.mine))
await fails('review',{...partnerReview,version:afterDelete.version,photoConsents:{[last.id]:true}},'invalid')
await ok('review',{...partnerReview,version:afterDelete.version,photoConsents:{},photoCategories:{}})
await as(A)
await fails('photo',{path:last.path},'not_found')
assert.equal((await detail()).photos[0].shareIncluded,true)
await ok('deletePhoto',{id,photoId:first.id})
assert.deepEqual((await detail()).photos,[])
assert.equal((await detail()).thumbnail,null)
assert.equal((await detail()).average,4.8)
assert.equal((await ok('state')).growth.xp,xpBeforeDelete)
await db.exec('reset role')
assert.equal((await sql('select count(*)::int n from duribun.files where path in ($1,$2) and due<=clock_timestamp()',[last.path,pathA])).n,2)
await db.exec('rollback')
assert.deepEqual(await detail(),beforeDelete)
console.log('PASS last photo removal, ownership, private preferences, cleanup, unchanged reviews and XP')
await ok('deleteReview',{id,version:(await detail()).version})
assert.ok(!(await detail()).partnerReview)
await fails('photo',{path:pathA},'not_found')
await ok('deletePhoto',{id,photoId:(await detail()).photos[0].id})
await addPhoto(B,id)
await ok('review',{...partnerReview,version:(await detail()).version})
assert.equal((await detail()).average,4.8)
await fails('undo',{id,version:(await detail()).version},'has_data')
const requestId=uuid(), path='v2/'+B+'/'+requestId+'.webp'
const upload={id,path,requestId}
await ok('stagePhoto',{...upload,parts:2})
await fails('addPhoto',upload,'missing_file')
await db.exec('reset role')
await sql("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[path])
await as(B)
await ok('addPhoto',upload)
assert.equal((await detail()).photos.filter(p=>p.mine).length,2)
for(let i=2;i<=10;i++){
    const token=uuid(), key='v2/'+B+'/'+token+'.webp'
    const data={id,path:key,requestId:token}
    if(i===10) {
        await fails('stagePhoto',data,'photo_limit')
    } else {
        await ok('stagePhoto',data)
        await db.exec('reset role')
        await sql("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[key])
        await as(B)
        await ok('addPhoto',data)
    }
}
assert.equal((await detail()).photos.filter(p=>p.mine).length,10)
const capped={...partnerReview,version:(await detail()).version}
await db.exec('begin; reset role')
await sql("insert into duribun.photos(place,actor,path) values($1,$2,'legacy/overflow')",[id,B])
await as(B)
await fails('review',capped,'photo_limit')
await db.exec('rollback')
await ok('review',capped)
await ok('deletePhoto',{id,photoId:(await detail()).photos[9].id})
await as(A)
await fails('deletePhoto',{id,photoId:(await detail()).photos.find(p=>!p.mine).id},'not_found')
await ok('photo',{path})
for(const [category,labels] of [
    ['restaurant',['맛','분위기','가성비','만족도']],
    ['activity',['재미','접근성','가성비','만족도']],
]){
    const {id}=await ok('register',{...direct,category})
    const result=await ok('detail',{id})
    await addPhoto(A,id)
    const metrics=ratings(4,labels)
    metrics[0].score=4.5
    const input={id,version:result.place.version,metrics:[...metrics].reverse(),comment:'가'.repeat(40)}
    await fails('review',{...input,tagIds:[tag]},'invalid')
    await ok('review',{...input,tagIds:[result.tags[0].id]})
    assert.equal((await read(id)).myReview.rating,4.1)
    assert.deepEqual((await read(id)).myReview.metrics,metrics)
}
for(let i=0;i<21;i++) await ok('register',{...direct,kind:'candidate',name:'후보'+i})
const page=await ok('list',{kind:'candidate'})
assert.ok(page.hasMore)
const tail=await ok('list',{kind:'candidate',offset:20})
assert.equal(tail.hasMore,false)
assert.equal(page.items.length,20)
assert.equal(tail.items.length,1)
assert.ok([...page.items,...tail.items].every(item=>Number.isFinite(Date.parse(item.recordedAt))))
assert.equal(new Set([...page.items,...tail.items].map(x=>x.id)).size,21)
const snapshot=await ok('list',{kind:'candidate',snapshot:true})
assert.deepEqual(snapshot.items,[...page.items,...tail.items])
assert.equal(snapshot.hasMore,false)
assert.equal((await ok('list',{kind:'candidate',snapshot:'true'})).items.length,20)
const targetRead={kind:'candidate',snapshot:true,changedIds:[snapshot.items[0].id]}
for(const invalid of [{snapshot:false},{changedIds:[]},{changedIds:[null]},{changedIds:'invalid'},
    {changedIds:['bad']},{changedIds:Array(21).fill(id)},{offset:20},{filter:'mine'}])
  await fails('list',{...targetRead,...invalid},'invalid')
const dropped=await ok('list',{...targetRead,changedIds:[uuid(),hidden.id]})
assert.deepEqual(dropped,{...snapshot,items:[],order:snapshot.items.map(p=>p.id),versions:snapshot.items.map(p=>p.version)})
await as(C)
const others=await ok('list',targetRead)
assert.equal(others.total,1)
assert.equal(others.items.length,0)
assert.ok(!others.order.includes(targetRead.changedIds[0]))
await as(A)
await db.exec('begin')
try {
  for(let i=21;i<251;i++) await ok('register',{...direct,kind:'candidate',name:'후보'+i})
  const batch=await ok('list',{kind:'candidate',snapshot:true})
  assert.equal(batch.total,251)
  assert.equal(batch.items.length,250)
  assert.equal(batch.hasMore,true)
  const remaining=await ok('list',{kind:'candidate',snapshot:true,offset:250})
  assert.equal(remaining.hasMore,false)
  assert.equal(new Set([...batch.items,...remaining.items].map(p=>p.id)).size,251)
  const order=[...batch.items,...remaining.items].map(p=>p.id)
  const versions=[...batch.items,...remaining.items].map(p=>p.version)
  const changes=await ok('list',{...targetRead,changedIds:[order[250],order[0],order[0],uuid()]})
  assert.deepEqual(changes,{...batch,order,versions,items:[batch.items[0],remaining.items[0]],hasMore:false})
  assert.ok(Buffer.byteLength(JSON.stringify(changes)) < Buffer.byteLength(JSON.stringify(batch))/3)
} finally {
  await db.exec('rollback')
}
await ok('disconnect',{coupleId})
const locked=await ok('state')
assert.equal(Date.parse(locked.deleteAfter)-Date.parse(locked.requestedAt),168*3600000)
await as(B)
await fails('photo',{path},'locked')
await fails('list',{kind:'candidate',snapshot:true},'locked')
await fails('list',targetRead,'locked')
console.log('PASS journal changes, permissions, privacy, order across pages, bounded payload, lock and rollback')
await fails('detail',{id},'locked')
await ok('restore',{coupleId})
await ok('disconnect',{coupleId})
await db.exec("reset role; update couples set delete_after=now() where status='disconnect_pending';update duribun.files set due=now()")
await fails('restore',{coupleId},'expired')
assert.equal((await ok('state')).status,'deleting')
const cleanup=async removed=>(await sql('select public.v2_cleanup($1) as result',[removed])).result
const {paths}=await cleanup([])
assert.ok(paths.includes(path))
assert.ok((await cleanup(paths)).paths.includes(path))
await sql('delete from storage.objects where name=any($1)',[paths])
await cleanup(paths)
assert.equal((await ok('state')).status,'none')
await as(C)
assert.equal((await ok('list',{kind:'candidate'})).total,1)
await db.exec('reset role;set role anon')
await assert.rejects(sql("select public.v2('state')"))
console.log('PASS rollback, legacy totals, invite, picks, pins, dates, blind photos, category reviews, pagination, cleanup, lock and deletion')
} catch(e) {
  console.error(e.message,e.where,e.detail,e.stack?.split('\n').slice(-3))
  process.exitCode=1
} finally { await db.close() }
