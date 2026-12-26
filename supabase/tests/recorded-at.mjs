// Isolated fixture timestamps distinguish creation from visits and edits.
import assert from 'node:assert/strict'

export async function verifyRecordedAt(migration,{db,sql,A,B,E,F,as,ok,ratings}) {
    await db.exec('begin')
    const access=()=>sql("select proowner,proacl::text from pg_proc where oid='duribun.browse(uuid,jsonb)'::regprocedure")
    const grants=await access()
    const registered='2023-02-01T09:15:24.125+09:00'
    const first='2024-05-10T10:00:00Z'
    const second='2024-08-23T15:30:00Z'
    const list=kind=>ok('list',{kind})
    await as(E)
    const cafe={category:'cafe',address:'서울'}
    const {id}=await ok('register',{...cafe,kind:'visited',name:'방문',date:'2020-01-01'})
    const pick=(await ok('register',{...cafe,kind:'candidate',name:'후보'})).id
    const detail=()=>ok('detail',{id})
    const version=async()=>(await detail()).place.version
    const review={id,metrics:ratings(4),tagIds:[(await detail()).tags[0].id],comment:'후기'}
    const check=async(expected,kind='visited',target=id)=>{
        const item=(await list(kind)).items.find(row=>row.id===target)
        assert.match(item.recordedAt,/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:\d{2})$/)
        assert.equal(Date.parse(item.recordedAt),Date.parse(expected))
    }
    await db.exec('reset role')
    await sql('update couple_places set created_at=$1 where id in ($2,$3)',[registered,id,pick])
    await as(E)
    const before=[await list('visited'),await list('candidate')]
    const legacy=await list('legacy')
    const prior=await detail()
    await db.exec('reset role')
    await db.exec(migration)
    assert.deepEqual(await access(),grants)
    await as(E)
    for(const [i,kind] of ['visited','candidate'].entries()) {
        const page=await list(kind)
        for(const item of page.items) {
            assert.ok(Number.isFinite(Date.parse(item.recordedAt)))
            delete item.recordedAt
        }
        assert.deepEqual(page,before[i])
    }
    assert.deepEqual(await list('legacy'),legacy)
    assert.deepEqual(await detail(),prior)
    await ok('updatePlace',{id,version:await version(),date:'2025-01-01',memo:'수정'})
    await check(registered)
    await as(F)
    await ok('interest',{id:pick,value:true})
    await check(registered,'candidate',pick)
    await as(E)
    await ok('review',{...review,version:await version()})
    await db.exec('reset role')
    await sql('update reviews set created_at=$1 where couple_place_id=$2 and author_id=$3',[first,id,E])
    await as(E)
    await check(first)
    await ok('review',{...review,version:await version(),comment:'바꾼 후기'})
    await check(first)
    await as(F)
    await check(registered) // The partner's completed review is still private.
    await ok('review',{...review,version:await version()})
    await db.exec('reset role')
    await sql('update reviews set created_at=$1 where couple_place_id=$2 and author_id=$3',[second,id,F])
    await as(F)
    await check(second)
    await as(E)
    await check(second)
    await db.exec('reset role')
    await sql('update reviews set incomplete=true where couple_place_id=$1 and author_id=$2',[id,F])
    await as(F)
    await check(registered)
    await as(E)
    await check(first)
    await db.exec('reset role')
    await sql('update reviews set incomplete=false where couple_place_id=$1 and author_id=$2',[id,F])
    await as(E)
    await ok('deleteReview',{id,version:await version()})
    await check(registered)
    await as(F)
    await check(second)
    // Imported reviews can predate the couple's own place record.
    const imported='2024-12-09T12:30:00Z'
    await db.exec('reset role')
    await sql('update couple_places set created_at=$1 where id=$2',[imported,id])
    await as(F)
    await check(imported)
    await as(A)
    await ok('create',{name:'다른 커플'})
    const {code}=await ok('state')
    await as(B)
    await ok('join',{code})
    assert.deepEqual((await list('visited')).items,[])
    assert.deepEqual((await list('candidate')).items,[])
    await db.exec('rollback')
    assert.deepEqual(await access(),grants)
    await as(E)
    assert.ok((await list('visited')).items.every(item=>!('recordedAt' in item)))
    await db.exec('reset role')
    console.log('PASS recordedAt registration, visible reviews only, edits, hidden timestamps, grants and rollback')
}
