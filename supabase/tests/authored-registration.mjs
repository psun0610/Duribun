import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyAuthoredRegistration(migration,{db,sql,A,B,C,E,as,ok,fails,ratings}) {
    const read = async id => (await ok('detail',{id})).place
    const classic = {kind:'candidate',category:'cafe',providerId:'98101',
        userName:'카카오맵 장소',userAddress:'미상',liveQuery:'검색용 문구'}
    const authored = {kind:'visited',userRegionCode:'서울',userPlaceName:'우리의 기록',category:'pending',
        date:'2024-02-29',visitTime:'07:05',memo:'함께'}
    const local = {...authored,address:'서울'}
    const linked = {...authored,providerId:'98102',liveQuery:'서울 우리의 기록'}
    const pick = {kind:'candidate',providerId:'98103',userRegionCode:'대구',userPlaceName:'내가 쓴 제목',
        liveQuery:'대구 내가 쓴 제목',autoCategory:true}
    await db.exec('begin')
    await as(A)
    await ok('create',{name:'test'})
    const {coupleId,code} = await ok('state')
    await as(B)
    await ok('join',{code})
    const old = await ok('register',classic)
    // A partially deployed form may not succeed on a DB that ignores new fields.
    await fails('register',{...local,category:'cafe'},'invalid')
    await fails('register',{...linked,category:'cafe'},'invalid')
    await db.exec('reset role')
    const before = async () => sql(`select pg_get_functiondef('duribun.change_place(text,jsonb,uuid,uuid)'::regprocedure) writer,
        pg_get_functiondef('duribun.write_first_rubric(jsonb,uuid,uuid)'::regprocedure) review,
        pg_get_viewdef('duribun.cards'::regclass) cards,pg_get_viewdef('duribun.entries'::regclass) entries`)
    const initial = await before()
    await db.exec('savepoint original')
    await db.exec(migration)
    await db.exec('rollback to original')
    assert.deepEqual(await before(),initial)
    assert.equal((await sql("select to_regprocedure('duribun.register_authored(jsonb,uuid,uuid)') f")).f,null)
    await db.exec(migration)
    for (const role of ['anon','authenticated','service_role']) {
        assert.equal((await sql("select has_function_privilege($1,'duribun.register_authored(jsonb,uuid,uuid)','execute') allowed",[role])).allowed,false)
    }
    await as(C)
    await fails('register',local,'forbidden')
    await as(A)
    for (const item of [
        {...local,userPlaceName:''},{...local,userPlaceName:'  '},{...local,userPlaceName:'가'.repeat(81)},
        {...local,userRegionCode:undefined},{...local,userRegionCode:'기타',address:'기타'},
        {...local,address:'대구'},{...local,address:'서울 중구 길 1'},
        {...local,address:'부산 중구 길 1',liveQuery:'부산 중구 길 1'},
        {...local,visitTime:null},{...local,visitTime:'3:00'},{...local,visitTime:'10:60'},{...local,visitTime:'24:00'},
        {...local,kind:'candidate',date:undefined},{...local,memo:'a'.repeat(201)},
        {...local,category:undefined},{...local,autoCategory:true,category:undefined},
        {...local,date:'2999-01-01'},{...local,date:'2024-02-30'},{...local,pin:{latitude:37,longitude:127}},
        {...linked,address:'외부 주소'},{...linked,liveQuery:'우리의 기록'},{...linked,providerId:'bad'},
        {...linked,userRegionCode:'부산'},{...linked,autoCategory:true},{...linked,providerUrl:'external'},
    ]) await fails('register',item,'invalid')
    const previous = await read(old.id)
    assert.equal(previous.name,'카카오맵 장소')
    assert.equal(previous.userPlaceName,null)
    assert.equal(previous.userRegionCode,null)
    assert.equal(previous.visitTime,null)
    assert.equal((await ok('register',{...pick,providerId:classic.providerId})).id,old.id)
    assert.equal((await read(old.id)).userPlaceName,null)
    assert.equal((await read(old.id)).liveQuery,classic.liveQuery)
    const request = {...linked,requestId:randomUUID()}
    const saved = await ok('register',request)
    assert.deepEqual(await ok('register',request),saved)
    assert.deepEqual((await ok('receipt',{requestId:request.requestId})).result,saved)
    await fails('register',linked,'visited')
    await as(B)
    const place = await read(saved.id)
    const first = (await ok('list',{kind:'visited',region:'서울'})).items[0]
    const delta = (await ok('list',{kind:'visited',snapshot:true,changedIds:[saved.id]})).items[0]
    for (const row of [place,first,delta]) {
        assert.equal(row.name,authored.userPlaceName)
        assert.equal(row.userPlaceName,authored.userPlaceName)
        assert.equal(row.userRegionCode,'서울')
        assert.equal(row.region,'서울')
        assert.equal(row.date,authored.date)
        assert.equal(row.visitTime,authored.visitTime)
        assert.equal(row.address,'미상')
        assert.equal(row.categoryDeferred,true)
        assert.equal(row.autoCategory,true)
        assert.equal(row.category,null)
    }
    assert.equal((await ok('match',{providerIds:[linked.providerId]})).matches[0].name,authored.userPlaceName)
    await db.exec('reset role')
    assert.deepEqual(await sql(`select name,category,address,place_url,latitude,longitude,provider_category_name
        from public.places where provider_place_id=$1`,[linked.providerId]),
        {name:linked.providerId,category:null,address:null,place_url:null,latitude:null,longitude:null,provider_category_name:null})
    await as(E)
    await fails('detail',{id:saved.id},'not_found')
    await fails('updatePlace',{id:saved.id,version:place.version,memo:'other'},'not_found')
    const other = await ok('register',{...linked,userPlaceName:'다른 커플',liveQuery:'서울 다른 커플',category:'activity'})
    assert.notEqual(other.id,saved.id)
    assert.equal((await read(other.id)).name,'다른 커플')
    await as(A)
    assert.equal((await read(saved.id)).name,authored.userPlaceName)
    await fails('updatePlace',{id:saved.id,version:place.version,userPlaceName:'변경'},'invalid')
    const {id} = await ok('register',pick)
    await as(B)
    assert.equal((await ok('register',{...pick,userPlaceName:'다른 이름',liveQuery:'대구 다른 이름'})).id,id)
    const candidate = await read(id)
    assert.equal(candidate.name,pick.userPlaceName)
    assert.equal(candidate.liveQuery,pick.liveQuery)
    assert.equal(candidate.autoCategory,true)
    assert.equal(candidate.categoryDeferred,null)
    await fails('register',{...pick,kind:'visited',visitTime:'10:00'},'existing_candidate')
    await ok('visit',{id,version:candidate.version,date:null})
    assert.equal((await read(id)).name,pick.userPlaceName)
    assert.equal((await read(id)).visitTime,null)
    await ok('undo',{id,version:(await read(id)).version})
    assert.equal((await read(id)).userRegionCode,pick.userRegionCode)

    const address = '전북특별자치도 전주시 예시길 2'
    const exact = await ok('register',{...authored,userRegionCode:'전북',address,liveQuery:address,category:'cafe'})
    assert.equal((await read(exact.id)).address,address)
    const manual = await ok('register',{...local,date:null,visitTime:'00:00'})
    const direct = await read(manual.id)
    assert.equal(direct.liveQuery,null)
    assert.equal(direct.latitude,null)
    assert.equal(direct.category,null)
    assert.equal(direct.visitTime,'00:00')
    await ok('updatePlace',{id:manual.id,version:direct.version,pin:{latitude:37,longitude:127},memo:'메모 수정'})
    const {place:edited,tags} = await ok('detail',{id:manual.id})
    assert.equal(edited.latitude,37)
    assert.equal(edited.visitTime,'00:00')
    assert.equal(edited.name,local.userPlaceName)
    const post = {id:manual.id,version:edited.version,metrics:ratings(4),comment:'좋아요',
        tagIds:[tags.find(t=>t.category==='cafe').id]}
    await fails('review',{...post,metrics:ratings(4.25)},'invalid')
    assert.equal((await read(manual.id)).category,null)
    await ok('review',post)
    assert.equal((await read(manual.id)).category,'cafe')
    await as(A)
    await fails('review',{...post,metrics:ratings(4,['맛','분위기','가성비','만족도'])},'conflict')
    await ok('review',post)
    assert.equal((await read(manual.id)).average,4)
    await ok('disconnect',{coupleId})
    await fails('register',local,'locked')
    await fails('detail',{id:saved.id},'locked')
    await db.exec('rollback')
    console.log('PASS authored registration, region and time, manual pins, pending rubrics, duplicate, replay, partner, isolation, legacy and rollback')
}
