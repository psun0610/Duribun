import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyVisits(migration,{db,as,A,B,E,ok,fails,ratings,addPhoto}) {
    const read = async id => (await ok('detail',{id})).place
    const list = async () => (await ok('list',{kind:'visited'})).items
    const start = {kind:'visited',userRegionCode:'서울',userPlaceName:'우리 카페',category:'pending',
        providerId:'99121', liveQuery:'서울 우리 카페',date:'2024-02-29',visitTime:'07:05',memo:'첫 방문'}
    await db.exec('begin')
    try {
        await db.exec(migration)
        await as(A)
        await ok('create',{name:'test'})
        const {code} = await ok('state')
        await as(B)
        await ok('join',{code})
        await as(A)
        const {id}=await ok('register',start)
        const original=await read(id)
        const repeat = {kind:'visited',revisitId:id,version:original.version,date:'2024-03-01',visitTime:'12:34'}
        await fails('register',{...repeat,date:start.date},'same_day')
        await fails('register',{...repeat,version:0},'conflict')
        await fails('register',{...repeat,visitTime:'24:00'},'invalid')
        await fails('register',{...repeat,userPlaceName:'변경'},'invalid')
        await as(E)
        await fails('register',repeat,'not_found')
        await as(A)
        const requestId=randomUUID()
        const next=await ok('register',{...repeat,requestId})
        assert.notEqual(next.id,id)
        assert.equal((await ok('register',{...repeat,requestId})).id,next.id)
        await fails('register',repeat,'same_day')
        const revisited = await read(next.id)
        assert.equal(revisited.venueId,original.venueId)
        const choices=(await ok('match',{providerIds:[start.providerId]})).matches
        assert.equal(choices.length,1)
        const source=await read(choices[0].id)
        assert.equal(choices[0].version,source.version)
        assert.equal(source.venueId,revisited.venueId)
        assert.equal(revisited.memo,'')
        assert.equal(revisited.visitTime,'12:34')
        assert.deepEqual(revisited.visits.map(row=>row.id),[next.id,id])
        await fails('updatePlace',{id:next.id,version:revisited.version,date:start.date},'same_day')
        await ok('updatePlace',{id:next.id,version:revisited.version,date:null,visitTime:null})
        assert.equal((await read(next.id)).visitTime,null)
        const path=await addPhoto(A,id)
        const myPhoto=(await read(id)).photos[0]
        const settings={id,version:(await read(id)).version,photoConsents:{[myPhoto.id]:true}}
        await fails('updatePlace',{...settings,memo:'x'},'invalid')
        await fails('updatePlace',{...settings,photoConsents:{[myPhoto.id]:1}},'invalid')
        await fails('updatePlace',{...settings,photoConsents:{[randomUUID()]:true}},'invalid')
        await as(B)
        await fails('updatePlace',settings,'invalid')
        await as(A)
        await ok('updatePlace',settings)
        const allowed=await read(id)
        assert.equal(allowed.photos[0].shareIncluded,true)
        assert.equal(allowed.myReview,undefined)
        await fails('updatePlace',{...settings,photoConsents:{[myPhoto.id]:false}},'conflict')
        await ok('updatePlace',{id,version:allowed.version,photoId:myPhoto.id,photoConsents:{[myPhoto.id]:false}})
        const revoked=await read(id)
        assert.equal(revoked.photos[0].shareIncluded,false)
        assert.equal(revoked.thumbnail,myPhoto.path)
        assert.equal(revoked.version,allowed.version+1)
        const quick={id,version:(await read(id)).version,metrics:[],rating:4.5,comment:'',tagIds:[],
            reviewMode:'simple',reviewCategory:'cafe',recommendation:'yes',reason:'평일에 추천'}
        for (const patch of [{rating:5.5},{rating:3.9},{rating:null},{reviewCategory:undefined},{metrics:ratings(1)},
            {recommendation:'meh'},{recommendation:'yes',reason:'대기가 길어요'},{reason:'임의 입력'}, {shareComment:'true'},{reviewMode:'legacy'}])
            await fails('review',{...quick,...patch},'invalid')
        await ok('review',quick)
        assert.equal((await read(id)).myReview.recommendation,'yes')
        assert.equal((await read(id)).myReview.reason,'평일에 추천')
        assert.deepEqual((await read(id)).myReview.metrics,[])
        assert.equal((await read(id)).myReview.shareComment,false)
        assert.equal((await read(id)).category,'cafe')
        await as(B)
        const own=(await list()).find(row=>row.id===id)
        assert.equal(own.venueId,revisited.venueId)
        assert.deepEqual(own.photos,[])
        assert.equal((await read(id)).partnerReview,undefined)
        assert.equal((await read(next.id)).visits[0].average,null)
        await ok('review',{...quick,reviewMode:'detailed',rating:1,metrics:ratings(5),
            comment:'다시',shareComment:true,recommendation:null,reason:null})
        const after=await read(id)
        assert.equal(after.average,4.8)
        assert.equal(after.myReview.rating,5)
        assert.equal(after.myReview.shareComment,true)
        assert.equal(after.partnerReview.recommendation,'yes')
        assert.equal((await list()).find(row=>row.id===id).photos[0].path,path)
        assert.equal((await read(next.id)).myReview,undefined)
        await ok('deleteReview',{id,version:after.version})
        assert.deepEqual((await list()).find(row=>row.id===id).photos,[])
        await as(E)
        await fails('detail',{id:next.id},'not_found')
        console.log('PASS revisit grouping, duplicate prevention, request replay, private photos, quick scores, explicit recommendations and isolated visit details')
    } finally {
        await db.exec('rollback')
    }
}
