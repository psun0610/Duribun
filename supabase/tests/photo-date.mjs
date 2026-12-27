import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

export async function verifyPhotoDate(migration,{db,sql,A,B,E,as,ok,fails,ratings,addPhoto}) {
    await db.exec('begin')
    await as(A)
    await ok('create',{name:'dates'})
    const {code,coupleId}=await ok('state')
    await as(B)
    await ok('join',{code})
    const {id}=await ok('register',{kind:'candidate',category:'cafe',name:'카페',address:'서울'})
    const original=await addPhoto(B,id)
    const detail=async ()=>(await ok('detail',{id})).place
    const version=async ()=>(await detail()).version
    const before=await detail()
    await db.exec('reset role')
    await db.exec(migration)
    for(const role of ['anon','authenticated','service_role']) {
        assert.deepEqual(await sql(`select has_function_privilege($1,'duribun.change_place_core(text,jsonb,uuid,uuid)','execute') as direct,
            has_column_privilege($1,'duribun.photos','captured_on','select,update') as day,
            has_table_privilege($1,'duribun.ordered_photos','select') as photos`,[role]),
        {direct:false,day:false,photos:false})
    }
    await as(B)
    assert.deepEqual(await detail(),{...before,photos:[{...before.photos[0],capturedOn:null}]})
    const legacy=await addPhoto(B,id)
    assert.equal((await detail()).photos.find(p=>p.path===legacy).capturedOn,null)
    await as(A)
    const staged=async ()=>{
        const requestId=uuid(), path='v2/'+A+'/'+requestId+'.webp'
        const input={id,path,requestId}
        await ok('stagePhoto',input)
        await db.exec('reset role')
        await sql("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[path])
        await as(A)
        return input
    }
    const input=await staged()
    const v=await version()
    const {today,tomorrow}=await sql(`select kst::text today,(kst+1)::text tomorrow
        from (select (clock_timestamp() at time zone 'Asia/Seoul')::date as kst) d`)
    for(const capturedOn of ['0000-01-01','2023-02-29','2024-04-31','2024-2-1','2024-02-29T10:22:00Z',
        '',{},123,tomorrow]) await fails('addPhoto',{...input,capturedOn},'invalid')
    assert.equal(await version(),v)
    const capturedOn='2024-02-29'
    const result=await ok('addPhoto',{...input,capturedOn})
    assert.deepEqual(await ok('addPhoto',{...input,capturedOn:today}),result)
    assert.equal(await version(),v+1)
    assert.ok(!JSON.stringify(await ok('receipt',{requestId:input.requestId})).includes(capturedOn))
    const latest=await staged()
    await ok('addPhoto',{...latest,capturedOn:today})
    const inspect=async ()=>(await detail()).photos.map(p=>[p.path,p.capturedOn])
    await as(E)
    await fails('detail',{id},'not_found')
    await as(B)
    await ok('orderPhotos',{id,version:await version(),photoIds:(await detail()).photos.map(p=>p.id).reverse()})
    const order=[[original,null],[legacy,null],[input.path,capturedOn],[latest.path,today]]
    assert.deepEqual(await inspect(),order)
    assert.ok(!JSON.stringify(await ok('list',{kind:'candidate'})).includes('capturedOn'))
    await ok('visit',{id,version:await version()})
    assert.deepEqual(await inspect(),order.slice(0,2))
    const review={id,comment:'좋아요',metrics:ratings(5),tagIds:[(await ok('detail',{id})).tags[0].id]}
    await ok('review',{...review,version:await version()})
    assert.ok(!JSON.stringify(await detail()).includes(capturedOn))
    await as(A)
    assert.deepEqual(await inspect(),order.slice(2))
    await ok('review',{...review,version:await version()})
    await as(B)
    assert.deepEqual(await inspect(),order)
    await ok('deleteReview',{id,version:await version()})
    assert.deepEqual(await inspect(),order.slice(0,2))
    await ok('disconnect',{coupleId})
    await fails('detail',{id},'locked')
    await db.exec('rollback')
    assert.equal((await sql("select count(*)::int n from pg_attribute where attrelid='duribun.photos'::regclass and attname='captured_on'")).n,0)
    console.log('PASS optional photo date, calendar, Korea, old clients, replay, permissions, hidden dates, order and rollback')
}
