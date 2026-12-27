import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

export async function verifyPhotoOrder(migration,{db,sql,A,B,E,as,ok,fails,ratings,addPhoto}) {
    await db.exec('begin')
    await as(A)
    await ok('create',{name:'album'})
    const {code,coupleId}=await ok('state')
    await as(B)
    await ok('join',{code})
    const register=async name=>(await ok('register',{kind:'candidate',category:'cafe',name,address:'서울'})).id
    const id=await register('카페')
    const detail=async ()=>(await ok('detail',{id})).place
    const version=async ()=>(await detail()).version
    const check=async (paths,cover=null)=>{
        const place=await detail()
        const card=(await ok('list',{kind:place.kind})).items.find(item=>item.id===id)
        assert.equal(card.thumbnail,paths[0])
        assert.equal(place.thumbnail,paths[0])
        assert.deepEqual(place.photos.map(p=>p.path),paths)
        for(const p of place.photos) {
            assert.equal(p.cover,p.path===cover)
            assert.equal('shareIncluded' in p,p.mine)
            assert.ok(!('display_slot' in p || 'displaySlot' in p))
        }
    }
    await as(A)
    const a=await addPhoto(A,id), b=await addPhoto(A,id)
    await as(B)
    const c=await addPhoto(B,id)
    const before=await detail()
    const [x,y,z]=before.photos.map(p=>p.id)
    await db.exec('reset role')
    await db.exec(migration)
    for(const role of ['anon','authenticated','service_role']) {
        assert.deepEqual(await sql(`select has_function_privilege($1,'duribun.order_photos(jsonb,uuid)','execute') as setter,
            has_column_privilege($1,'duribun.photos','display_slot','select,update') as slot,
            has_table_privilege($1,'duribun.ordered_photos','select') as direct`,[role]),
        {setter:false,slot:false,direct:false})
    }
    await as(B)
    await check([c,b,a])
    const other=await register('다른 곳')
    await addPhoto(B,other)
    const wrong=(await ok('detail',{id:other})).place.photos[0].id
    const input={id,version:before.version,photoIds:[x,z,y]}
    for(const patch of [{version:null},{version:'1'},{mine:true},
        ...[null,[],x,[x,y],[x,y,x],[x,y,wrong],[x,z,uuid()],[x,z,null]].map(photoIds=>({photoIds}))])
        await fails('orderPhotos',{...input,...patch},'invalid')
    await as(E)
    await fails('orderPhotos',input,'not_found')
    await as(B)
    const request={...input,requestId:uuid()}
    const saved=await ok('orderPhotos',request)
    assert.deepEqual(saved,{ok:true,id,kind:'candidate'})
    assert.deepEqual(await ok('orderPhotos',request),saved)
    assert.deepEqual((await ok('receipt',{requestId:request.requestId})).result,saved)
    assert.equal(await version(),before.version+1)
    await check([a,c,b])
    await db.exec('reset role')
    const record=await sql(`select payload,private from realtime.messages
        where topic=$1 and event='changed' and payload->>'id'=$2
        order by ctid desc limit 1`,['journal:'+coupleId,id])
    assert.deepEqual(record,{private:true,payload:{kind:'picks',id,delivery:record.payload.delivery}})
    await as(A)
    await check([a,c,b])
    await fails('orderPhotos',input,'conflict')
    await ok('setCover',{id,photoId:z,version:await version()})
    await ok('orderPhotos',{id,version:await version(),photoIds:[y,x,z]})
    await check([c,b,a],c)
    await ok('visit',{id,version:await version()})
    await check([b,a])
    await fails('orderPhotos',{...input,version:await version()},'invalid')
    await ok('orderPhotos',{id,version:await version(),photoIds:[x,y]})
    const d=await addPhoto(A,id)
    await check([a,b,d])
    const review={id,comment:'좋아요',metrics:ratings(5),tagIds:[(await ok('detail',{id})).tags[0].id]}
    await ok('review',{...review,version:await version()})
    await as(B)
    await check([c],c)
    await ok('review',{...review,version:await version()})
    await check([c,a,b,d],c)
    await ok('deletePhoto',{id,photoId:z})
    await as(A)
    await check([a,b,d])
    await fails('orderPhotos',{...input,version:await version()},'invalid')
    const final={id,version:await version(),photoIds:(await detail()).photos.map(p=>p.id)}
    await ok('disconnect',{coupleId})
    await fails('orderPhotos',final,'locked')
    await db.exec('rollback')
    assert.equal((await sql("select to_regprocedure('duribun.order_photos(jsonb,uuid)') proc")).proc,null)
    console.log('PASS shared photo order, cover, hidden photos, additions, deletion, permissions, replay, delivery and rollback')
}
