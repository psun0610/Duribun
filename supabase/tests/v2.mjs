// Disposable PostgreSQL only. Auth, Storage metadata and grants are fixtures.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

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
try {
await db.exec(readFileSync(new URL('./isolated.sql',import.meta.url),'utf8'))
const legacySpace=uuid(), records=[uuid(),uuid(),uuid()]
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
    await db.exec(readFileSync(new URL(file,base),'utf8'))
    assert.equal((await sql("select count(*)::int n from duribun.photos")).n,11)
    await db.exec('rollback')
  }
  await db.exec(readFileSync(new URL(file,base),'utf8'))
}
assert.equal((await sql("select count(*)::int n from couple_places where is_public")).n,0)
await as(E)
assert.equal((await ok('list',{kind:'legacy'})).total,1)
const oldRecord=(await ok('detail',{id:records[1]})).place
assert.equal(oldRecord.date,null)
assert.equal(oldRecord.myReview.metrics[0].score,4)
assert.ok(oldRecord.photos.every(p=>p.mine))
assert.equal(oldRecord.photos.length,11)
assert.ok((await ok('detail',{id:records[2]})).place.myReview.incomplete)
await as(F)
assert.ok(!(await ok('detail',{id:records[1]})).place.partnerReview)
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
const input={name:'test',address:'서울 종로구',providerId:'42',category:'cafe',kind:'candidate'}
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
const visit={id,date:'2024-01-01',version:(await detail()).version}
await fails('visit',{...visit,date:'2999-01-01'},'invalid')
await ok('visit',visit)
await fails('visit',visit,'conflict')
await ok('undo',{id,version:(await detail()).version})
assert.ok((await detail()).partner)
await ok('visit',{...visit,version:(await detail()).version})
await as(C)
await fails('detail',{id},'not_found')
assert.notEqual((await ok('register',input)).id,id)
await as(A)
const tag=(await ok('detail',{id})).tags[0].id
const review={requestId:uuid(),id,version:(await detail()).version,rating:4.5,tagIds:[tag],comment:'private'}
await ok('review',review)
await ok('review',review)
assert.ok((await ok('receipt',{requestId:review.requestId})).result.ok)
await as(B)
assert.ok((await detail()).partnerRated)
assert.ok(!(await detail()).partnerReview)
assert.ok(!(await detail()).average)
await assert.rejects(sql('select * from reviews'))
await assert.rejects(sql('select * from friend_couple_place_summaries'))
await assert.rejects(sql('select public.v2_cleanup()'))
await ok('review',{id,version:review.version,rating:5,tagIds:[tag]})
await fails('review',{id,version:review.version,rating:2},'conflict')
assert.equal((await detail()).average,4.8)
assert.equal((await detail()).commonTags.length,1)
await ok('deleteReview',{id,version:(await detail()).version})
assert.ok(!(await detail()).partnerReview)
await ok('review',{id,version:(await detail()).version,rating:5})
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
assert.equal((await detail()).photos.length,1)
for(let i=1;i<=10;i++){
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
assert.equal((await detail()).photos.length,10)
await ok('deletePhoto',{id,photoId:(await detail()).photos[9].id})
await as(A)
await fails('deletePhoto',{id,photoId:(await detail()).photos[0].id},'not_found')
await ok('photo',{path})
await ok('disconnect',{coupleId})
const locked=await ok('state')
assert.equal(Date.parse(locked.deleteAfter)-Date.parse(locked.requestedAt),168*3600000)
await as(B)
await fails('photo',{path},'locked')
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
console.log('PASS migrations, invite, interest, visits, blind review, storage queue, lock and deletion')
} catch(e) {
  console.error(e.message,e.where,e.detail,e.stack?.split('\n').slice(-3))
  process.exitCode=1
} finally { await db.close() }
