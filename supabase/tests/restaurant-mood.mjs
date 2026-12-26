// Run across the migration boundary in v2.mjs's disposable PostgreSQL.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

export async function verifyRestaurantMood(migration,{db,sql,E,F,as,ok,fails}) {
    await db.exec('begin')
    await as(E)
    const register=async name=>(await ok('register',{kind:'visited',name,address:'서울',category:'restaurant'})).id
    const id=await register('식당')
    const legacyId=await register('이전 식당')
    const detail=async target=>(await ok('detail',{id:target})).place
    const tagIds=[(await ok('detail',{id})).tags[0].id]
    const oldMetrics=['맛','청결도','가성비','만족도'].map((label,i)=>({label,score:[5,1,4,4][i]}))
    const metrics=oldMetrics.map(m=>m.label==='청결도'?{label:'분위기',score:5}:m)
    const old={id,metrics:oldMetrics,comment:'기록',tagIds,version:(await detail(id)).version,requestId:uuid()}
    await ok('review',old)
    await ok('review',{...old,id:legacyId,version:(await detail(legacyId)).version,requestId:uuid()})
    await db.exec('reset role')
    // One review already has a pre-v2 snapshot. The other has never been edited.
    const snapshot=[{key:'overall',label:'종합',score:3}]
    await sql('update reviews set previous_rating=3,previous_metrics=$2 where couple_place_id=$1',[id,JSON.stringify(snapshot)])
    await sql('update reviews set previous_rating=rating,previous_metrics=null,legacy=true where couple_place_id=$1',[legacyId])
    await as(E)
    const before=await detail(id)
    const legacy=await detail(legacyId)
    await db.exec('reset role')
    await db.exec(migration)
    assert.deepEqual(await sql("select key,label from duribun.rating_options('restaurant') where pos=2"),
        {key:'mood',label:'분위기'})
    assert.equal((await sql(`select count(*)::int n from pg_proc
        where oid in ('duribun.rating_options(public.place_category)'::regprocedure,'duribun.details(uuid)'::regprocedure)
          and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute')
            or has_function_privilege('service_role',oid,'execute'))`)).n,0)
    await as(E)
    assert.deepEqual(await detail(id),before)
    assert.deepEqual(await detail(legacyId),legacy)
    assert.deepEqual(before.myReview.metrics,oldMetrics)
    await as(F)
    assert.equal((await detail(id)).partnerReview,undefined)
    const write={id,metrics,comment:'새 후기',tagIds,version:before.version}
    for(const invalid of [oldMetrics,metrics.filter(m=>m.label!=='분위기'),[...metrics,oldMetrics[1]],
        [metrics[0],metrics[1],metrics[1],metrics[3]],metrics.map(m=>m.label==='분위기'?{...m,score:0}:m)]) {
        await fails('review',{...write,metrics:invalid},'invalid')
        assert.equal((await detail(id)).version,write.version)
    }
    await ok('review',write)
    const mixed=await detail(id)
    assert.deepEqual(mixed.myReview.metrics,metrics)
    assert.deepEqual(mixed.partnerReview.metrics,oldMetrics)
    assert.equal(mixed.myReview.rating,4.5)
    assert.equal(mixed.partnerReview.rating,3.5)
    assert.equal(mixed.average,4)
    await as(E)
    await fails('review',{...write,version:mixed.version,metrics:oldMetrics},'invalid')
    assert.deepEqual((await detail(id)).myReview,before.myReview)
    await ok('review',{...write,version:mixed.version})
    await ok('review',old) // A receipt retry from an older tab cannot rewrite this edit.
    assert.deepEqual((await detail(id)).myReview.metrics,metrics)
    assert.equal((await detail(id)).average,4.5)
    await ok('review',{...write,id:legacyId,version:legacy.version})
    await db.exec('reset role')
    const history=target=>sql('select previous_rating::float8,previous_metrics from reviews where couple_place_id=$1 and author_id=$2',[target,E])
    assert.deepEqual(await history(id),{previous_rating:3,previous_metrics:snapshot})
    const original=await history(legacyId)
    assert.equal(original.previous_rating,3.5)
    assert.deepEqual(original.previous_metrics.find(m=>m.key==='cleanliness'),{key:'cleanliness',label:'청결도',score:1})
    assert.equal((await sql(`select count(*)::int n from review_ratings rr join reviews r on r.id=rr.review_id
        where r.couple_place_id=$1 and rr.rating_key='mood' and rr.rating_label='분위기' and rr.score=5`,[id])).n,2)
    await db.exec('rollback')
    assert.equal((await sql("select key from duribun.rating_options('restaurant') where pos=2")).key,'cleanliness')
    console.log('PASS restaurant mood, old scores and snapshots, mixed reviews, old client replay and rollback')
}
