import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

// Disposable PostgreSQL only. Use public.v2 for both writes and assertions
// about the data either member can see.
export async function verifyPlaceCover(migration,{db,sql,A,B,E,as,ok,fails,ratings,addPhoto}) {
    await db.exec('begin')
    await as(A)
    await ok('create',{name:'cover'})
    const {code,coupleId}=await ok('state')
    await as(B)
    await ok('join',{code})
    const register=async name=>(await ok('register',{kind:'candidate',category:'cafe',name,address:'서울'})).id
    const id=await register('카페')
    const detail=async ()=>(await ok('detail',{id})).place
    const version=async ()=>(await detail()).version
    const check=async expected=>{
        const place=await detail()
        const list=(await ok('list',{kind:place.kind})).items.find(item=>item.id===id)
        assert.equal(place.thumbnail,expected)
        assert.equal(list.thumbnail,expected)
        if(expected) assert.ok(place.photos.some(p=>p.path===expected))
        assert.ok(place.photos.every(p=>!('is_cover' in p)))
    }
    await as(A)
    const early=await addPhoto(A,id)
    await as(B)
    const late=await addPhoto(B,id)
    await check(late)
    const before=await detail()
    const [first,second]=before.photos
    assert.equal(first.path,early)
    assert.equal(second.path,late)
    await db.exec('reset role')
    await db.exec(migration)
    for(const role of ['anon','authenticated','service_role']) {
        const perms=await sql(`select has_function_privilege($1,'duribun.set_cover(jsonb,uuid)','execute') as setter,
            has_function_privilege($1,'duribun.change_place(text,jsonb,uuid,uuid)','execute') as direct,
            has_column_privilege($1,'duribun.photos','is_cover','select,update') as flag,
            has_table_privilege($1,'duribun.cards','select') as cards`,[role])
        assert.deepEqual(perms,{setter:false,direct:false,flag:false,cards:false})
    }
    await as(B)
    assert.deepEqual(await detail(),before)
    const other=await register('다른 곳')
    await addPhoto(B,other)
    const wrongPhoto=(await ok('detail',{id:other})).place.photos[0]
    const input={id,photoId:first.id,version:before.version}
    for(const change of [{photoId:null},{version:null},{version:'2'},{photoId:'bad'}, {shareIncluded:true}])
        await fails('setCover',{...input,...change},'invalid')
    await fails('setCover',{...input,photoId:wrongPhoto.id},'not_found')
    await as(E)
    await fails('setCover',input,'not_found')
    await as(B)
    const state=await ok('state')
    const request={...input,requestId:uuid()}
    const receipt=await ok('setCover',request)
    assert.deepEqual(receipt,{ok:true,id,kind:'candidate'})
    assert.deepEqual((await ok('receipt',{requestId:request.requestId})).result,receipt)
    assert.deepEqual(await ok('setCover',request),receipt)
    assert.equal(await version(),before.version+1)
    assert.deepEqual((await ok('state')).growth,state.growth)
    assert.deepEqual((await detail()).photos,before.photos)
    await check(early)
    await as(A)
    await check(early)
    await fails('setCover',{...input,photoId:second.id},'conflict')
    const latest=async kind=>{
        await db.exec('reset role')
        const record=await sql(`select payload,private from realtime.messages
            where topic=$1 and event='changed' and payload->>'id'=$2
            order by ctid desc limit 1`,['journal:'+coupleId,id])
        const key=record.payload.delivery
        assert.match(key,/^[a-f0-9]{64}$/)
        assert.deepEqual(record,{private:true,payload:{kind,id,delivery:key}})
        return key
    }
    const key=await latest('picks')
    const signal=async kind=>(await sql('select public.journal_signal($1,$2,$3) sent',[coupleId,key,kind])).sent
    await as(B)
    assert.equal(await signal('retry'),true)
    await as(A)
    assert.equal(await signal('ack'),true)
    await as(B)
    const newest=await addPhoto(B,id)
    await check(early)
    await ok('visit',{id,version:await version()})
    await check(newest)
    await fails('setCover',{...input,version:await version()},'not_found')
    await fails('photo',{path:early},'not_found')
    await as(A)
    await check(early)
    await ok('undo',{id,version:await version()})
    await as(B)
    await check(early)
    await ok('visit',{id,version:await version()})
    const tags=(await ok('detail',{id})).tags
    const review={id,comment:'좋아요',metrics:ratings(5),tagIds:[tags[0].id]}
    await ok('review',{...review,version:await version()})
    await check(newest)
    await as(A)
    await ok('review',{...review,version:await version()})
    await check(early)
    await ok('setCover',{id,photoId:second.id,version:await version()})
    await check(late)
    const newKey=await latest('places')
    assert.notEqual(newKey,key)
    await as(B)
    await check(late)
    await ok('setCover',request) // old receipt cannot revert a newer choice
    await check(late)
    await ok('deleteReview',{id,version:await version()})
    await as(A)
    await check(early)
    await fails('photo',{path:late},'not_found')
    await fails('setCover',{id,photoId:second.id,version:await version()},'not_found')
    await as(B)
    await ok('review',{...review,version:await version()})
    await as(A)
    await check(late)
    await fails('deletePhoto',{id,photoId:second.id},'not_found')
    await as(B)
    await ok('deletePhoto',{id,photoId:second.id})
    await check(newest)
    await as(A)
    await check(newest)
    await db.exec('reset role')
    await sql("update duribun.photos set added='2026-09-01' where place=$1",[id])
    const tie=await sql('select path from duribun.photos where place=$1 order by id desc limit 1',[id])
    await as(A)
    await check(tie.path)
    const final={id,version:await version(),photoId:first.id}
    await ok('disconnect',{coupleId})
    await fails('setCover',final,'locked')
    await db.exec('rollback')
    assert.equal((await sql("select to_regprocedure('duribun.set_cover(jsonb,uuid)') proc")).proc,null)
    console.log('PASS shared place cover, visibility, latest fallback, cross-couple denial, revisions, replay, journal and rollback')
}
