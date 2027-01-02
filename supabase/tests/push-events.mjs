// Local-only integration with the real v2 writes. No providers or external DB.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const db = new PGlite({extensions:{pgcrypto}})
const base = new URL('../migrations/',import.meta.url)
const migration = '20270111000000_push_events.sql'
const policy = '20270114000000_push_no_proposals.sql'
const migrations = readdirSync(base).filter(f=>f.endsWith('.sql')).sort()
const apply = file=>db.exec(readFileSync(new URL(file,base),'utf8'))
const sql = async (q,params=[]) => (await db.query(q,params)).rows[0]
const [A,B,C,D] = [uuid(),uuid(),uuid(),uuid()]
async function as(user) {
    await db.exec("reset role; set role authenticated; set test.uid='"+user+"'")
}
async function ok(user,action,input={}) {
    await as(user)
    const {result}=await sql('select public.v2($1,$2::jsonb) result',
        [action,JSON.stringify({requestId:uuid(),...input})])
    assert.equal(result.ok,true,action+' '+JSON.stringify(result))
    return result
}
async function push(user,action='state',input={}) {
    await as(user)
    return (await sql('select public.push_client($1,$2::jsonb) result',[action,JSON.stringify(input)])).result
}
async function pair(first,second) {
    await ok(first,'create',{name:'test'})
    const {code,coupleId} = await ok(first,'state')
    await ok(second,'join',{code})
    return coupleId
}
const place=(name,kind='candidate')=>({name,kind,category:'cafe',address:'서울'})
const register=async(name,kind)=>(await ok(A,'register',place(name,kind))).id
const detail=async(user,id)=>ok(user,'detail',{id})
async function change(user,action,id) {
    const {place,tags}=await detail(user,id)
    const metrics=['커피맛','디저트','분위기','좌석편의','만족도'].map(label=>({label,score:4}))
    return ok(user,action,{id,version:place.version,...(action==='review'?
        {tagIds:[tags[0].id],comment:'private',metrics}:{})})
}
const events=async (user,kind)=>(await push(user)).unread.filter(e=>e.kind===kind)
const targets=async (user,kind)=>(await events(user,kind)).map(e=>e.target)
const assertEmpty=async user=>assert.deepEqual((await push(user)).unread,[])

try {
    await db.exec(readFileSync(new URL('./isolated.sql',import.meta.url),'utf8'))
    for(const file of migrations.filter(f=>f<migration)) await apply(file)
    for(const id of [A,B,C,D]) {
        await sql('insert into auth.users(id) values ($1)',[id])
        await sql("insert into profiles(id,display_name) values ($1,'test')",[id])
    }
    const coupleId=await pair(A,B)
    const otherSpace=await pair(C,D)
    const earlier=await register('과거')
    await ok(B,'interest',{id:earlier,value:true})
    const oldVisit=await register('과거 후기','visited')
    await change(A,'review',oldVisit)
    await change(B,'review',oldVisit)
    await db.exec('reset role')
    await db.exec('begin')
    // The worker extension guard must detect the disposable PGlite fixture.
    await sql("select set_config('test.uid',$1,true)",[A])
    for(const file of migrations.filter(f=>f>=migration && f<policy)) await apply(file)

    // A pending v1.1 proposal survives the upgrade, but its queue entry,
    // notification link and preference must not. Exercise the rollback too.
    await push(D,'settings',{enabled:true,kinds:[2,4,5,6]})
    await ok(C,'proposePet',{coupleId:otherSpace,revision:0,species:'dog',name:'두리'})
    const before=await ok(D,'state')
    assert.deepEqual(before.pair.pet,{name:'두리',species:'dog',mine:false,accepted:false})
    const [legacy]=await events(D,4)
    assert.equal(legacy.revision,1)
    await db.exec('reset role')
    const batch=await sql('insert into duribun.push_dispatch(recipient,space,kind,claimed_at,local_day,device_ids,sent) '+
        "values($1,$2,4,clock_timestamp(),current_date,'{}',true) returning id",[D,otherSpace])
    await sql('update duribun.push_events set dispatch_id=$1 where id=$2',[batch.id,legacy.id])
    assert.equal((await push(D,'open',batch)).kind,4)
    await db.exec('reset role; savepoint upgrade')
    await apply(policy)
    assert.deepEqual(await push(D,'open',batch),{})
    await db.exec('rollback to savepoint upgrade; release savepoint upgrade')
    assert.equal((await push(D,'open',batch)).kind,4)
    assert.deepEqual((await push(D)).kinds,[2,4,5,6])
    await db.exec('reset role')
    await apply(policy)
    assert.deepEqual((await ok(D,'state')).pair,before.pair)
    assert.deepEqual(await push(D,'open',batch),{})
    assert.deepEqual(await push(D),{enabled:true,kinds:[2,5,6],deviceId:null,unread:[]})
    await ok(D,'acceptPet',{coupleId:otherSpace,revision:1})
    assert.equal((await ok(C,'state')).pair.pet.accepted,true)
    await db.exec('reset role')
    assert.equal((await sql('select count(*)::int n from duribun.push_dispatch where kind=4')).n,0)
    console.log('PASS v1.2 upgrade and rollback, old 04 links removed, other settings and pending proposal preserved')

    for(const role of ['anon','authenticated','service_role']) {
        const perms=await sql("select has_function_privilege($1,'public.push_client(text,jsonb)','execute') client,"+
            " has_function_privilege($1,'public.push_subscribe(uuid,jsonb)','execute') sub,"+
            " exists(select from pg_proc p join pg_namespace n on p.pronamespace=n.oid"+
            " where n.nspname='duribun' and p.proname like 'push_%' and has_function_privilege($1,p.oid,'execute')) direct,"+
            " exists(select from pg_class c join pg_namespace n on c.relnamespace=n.oid"+
            " where n.nspname='duribun' and c.relkind='r' and c.relname like 'push_%' and"+
            " (not c.relrowsecurity or has_table_privilege($1,c.oid,'select,insert,update,delete'))) tables",[role])
        assert.deepEqual(perms,{client:role==='authenticated',sub:role==='service_role',direct:false,tables:false})
    }
    for(const [start,target,n] of [
        ['2024-01-01','2024-04-08',null],['2024-01-01','2024-04-09',0],
        ['2024-01-01','2024-04-10',null],['2024-01-01','2024-01-01',null],
        ['2024-02-29','2025-02-28',1],['2024-02-29','2028-02-29',4],
        ['2026-12-30','2026-12-29',null],[null,'2026-01-01',null]
    ]) assert.equal((await sql('select duribun.push_anniversary($1,$2) n',[start,target])).n,n)

    assert.deepEqual(await push(A),{enabled:false,kinds:[1,2,3],unread:[],deviceId:null})
    await ok(B,'interest',{id:earlier,value:false})
    await ok(B,'interest',{id:earlier,value:true})
    await change(B,'deleteReview',oldVisit)
    await change(B,'review',oldVisit)
    await assertEmpty(A)
    await assertEmpty(B)

    const endpoint='https://fcm.googleapis.com/fcm/send/'+uuid()
    const device={endpoint,p256dh:'a'.repeat(87),auth:'b'.repeat(22)}
    async function subscribe(user,data=device) {
        await db.exec('reset role; set role service_role')
        return (await sql('select public.push_subscribe($1,$2::jsonb) result',[user,JSON.stringify(data)])).result
    }
    for (const bad of [{endpoint:'http://localhost/'},{auth:'bad'},{recipient:B},{p256dh:'test'}])
        assert.equal((await subscribe(A,{...device,...bad})).error,'invalid')
    const {id:deviceA}=await subscribe(A)
    assert.ok(deviceA)
    assert.equal((await subscribe(A)).id,deviceA)
    assert.equal((await push(A,'state',{endpoint})).deviceId,deviceA)
    assert.equal((await push(B,'state',{endpoint})).deviceId,null)
    const {id:deviceB}=await subscribe(B)
    assert.notEqual(deviceA,deviceB)
    await push(A,'unsubscribe',{endpoint})
    assert.equal((await push(A,'state',{endpoint})).deviceId,null)
    assert.equal((await push(B,'state',{endpoint})).deviceId,deviceB)
    assert.equal((await push(B,'unsubscribe',{endpoint})).deviceId,null)
    for(const kinds of [[1,1],[0],[4],[1,2,3,4],[7],['1'],[null],null])
        assert.equal((await push(A,'settings',{enabled:true,kinds})).error,'invalid')
    assert.equal((await push(B,'state',{recipient:A})).error,'invalid')
    assert.deepEqual((await push(A,'settings',{enabled:true,kinds:[6,1]})).kinds,[1,6])
    const enabled=async(user,kind)=>{
        await db.exec('reset role')
        return (await sql('select duribun.push_enabled($1,$2) enabled',[user,kind])).enabled
    }
    assert.equal(await enabled(A,1),true)
    assert.equal(await enabled(A,2),false)
    assert.equal(await enabled(D,4),false)
    assert.equal(await enabled(A,7),true)
    assert.equal(await enabled(B,7),false)
    assert.equal(await enabled(A,6),true)
    await push(A,'view',{kind:6})
    assert.equal(await enabled(A,6),false)
    await push(A,'view',{kind:6,active:false})
    assert.equal(await enabled(A,6),true)
    console.log('PASS migration history, ACLs, anniversary dates, per-device ownership, preferences and visibility')

    await db.exec('reset role')
    await apply('20270222000000_notification_inbox.sql')
    const inbox=async(user,space=coupleId)=>{
        await as(user)
        return (await sql('select public.notification_inbox($1) result',[space])).result
    }
    const single=await register('한 곳')
    assert.deepEqual(await targets(B,5),[single])
    const [{id:pick}]=await events(B,5)
    await push(C,'read',{ids:[pick]})
    await push(A,'read',{ids:[pick]})
    assert.deepEqual(await targets(B,5),[single])
    assert.equal((await inbox(B)).find(e=>e.id===pick).read,false)
    assert.deepEqual(await inbox(C),[])
    assert.deepEqual(await inbox(B,otherSpace),[])
    await push(B,'read',{ids:[pick]})
    assert.equal((await inbox(B)).find(e=>e.id===pick).read,true)
    await db.exec('reset role; savepoint retention')
    await sql("update duribun.push_events set read_at=statement_timestamp()-interval '335 hours' where id=$1",[pick])
    assert.ok((await inbox(B)).some(e=>e.id===pick))
    await db.exec('reset role')
    await sql("update duribun.push_events set read_at=statement_timestamp()-interval '336 hours' where id=$1",[pick])
    assert.ok(!(await inbox(B)).some(e=>e.id===pick))
    await db.exec('reset role; select duribun.prune_read_notifications()')
    assert.equal(await sql('select id from duribun.push_events where id=$1',[pick]),undefined)
    await db.exec('rollback to savepoint retention; release savepoint retention')
    await assertEmpty(B)
    const shared=await register('둘 다')
    const matching={id:shared,value:true,requestId:uuid()}
    await ok(B,'interest',matching)
    await ok(B,'interest',matching)
    await ok(B,'interest',{id:shared,value:true})
    assert.deepEqual(await targets(A,1),[shared])
    await assertEmpty(B)
    await ok(B,'interest',{id:shared,value:false})
    await ok(B,'interest',{id:shared,value:true})
    await assertEmpty(A)
    await assertEmpty(B)
    const restore=await register('후보 복원')
    await ok(B,'interest',{id:restore,value:true})
    assert.deepEqual(await targets(A,1),[restore])
    await change(B,'visit',restore)
    await change(B,'undo',restore)
    await assertEmpty(A)
    await assertEmpty(B)
    const remove=await register('후보 삭제')
    await ok(A,'interest',{id:remove,value:false,confirmed:true})
    await assertEmpty(B)
    const recreate=await register('후보 삭제')
    assert.notEqual(recreate,remove)
    await assertEmpty(B)
    const visit=await register('후기','visited')
    await assertEmpty(B)
    await change(A,'review',visit)
    assert.deepEqual(await targets(B,2),[visit])
    await assertEmpty(A)
    await change(A,'review',visit)
    assert.deepEqual(await targets(B,2),[visit])
    await change(B,'review',visit)
    await assertEmpty(B)
    assert.deepEqual(await targets(A,3),[visit])
    await change(B,'deleteReview',visit)
    await assertEmpty(A)
    await change(B,'review',visit)
    await assertEmpty(A)
    await assertEmpty(B)
    const second=await register('두 번째 후기','visited')
    await change(B,'review',second)
    assert.deepEqual(await targets(A,2),[second])
    await change(B,'deleteReview',second)
    await change(B,'review',second)
    await assertEmpty(A)
    await change(A,'review',second)
    assert.deepEqual(await targets(B,3),[second])
    await push(B,'read',{ids:(await events(B,3)).map(e=>e.id)})
    await assertEmpty(B)
    await assertEmpty(C)
    console.log('PASS private unread state, picks, undo, venue duplicate, first and joint review milestones')

    const offer={coupleId,species:'cat',name:'두리'}
    await ok(A,'proposePet',{...offer,revision:0})
    assert.deepEqual((await ok(B,'state')).pair.pet,{name:'두리',species:'cat',mine:false,accepted:false})
    await assertEmpty(B)
    await ok(A,'pairSettings',{coupleId,revision:1,name:'이름'})
    assert.equal((await ok(B,'state')).pair.revision,2)
    await assertEmpty(B)
    await ok(B,'proposePet',{...offer,revision:2,species:'bear',name:'곰이'})
    assert.deepEqual((await ok(A,'state')).pair.pet,{name:'곰이',species:'bear',mine:false,accepted:false})
    await assertEmpty(B)
    await assertEmpty(A)
    await ok(A,'acceptPet',{coupleId,revision:3})
    assert.deepEqual((await ok(B,'state')).pair.pet,{name:'곰이',species:'bear',mine:true,accepted:true})
    await assertEmpty(A)
    await assertEmpty(B)
    await db.exec('reset role')
    assert.equal((await sql('select count(*)::int n from duribun.push_events where kind=4')).n,0)
    console.log('PASS proposal, re-proposal and acceptance without any 04 notification events')
    await register('일반 예약')
    const lock={coupleId,requestId:uuid()}
    await ok(A,'disconnect',lock)
    await ok(A,'disconnect',lock)
    await ok(B,'disconnect',{coupleId})
    const state=await ok(A,'state')
    assert.equal(state.status,'locked')
    assert.equal(Date.parse(state.deleteAfter)-Date.parse(state.requestedAt),168*3600000)
    assert.deepEqual((await push(B)).unread.map(e=>e.kind),[7])
    await assertEmpty(A)
    await ok(B,'restore',{coupleId})
    assert.deepEqual((await push(A)).unread.map(e=>e.kind),[7])
    assert.deepEqual((await push(B)).unread.map(e=>e.kind),[7])
    await assertEmpty(C)
    await db.exec('reset role')
    assert.equal((await sql('select count(*)::int n from duribun.push_events where kind<>7 and cancelled_at is null')).n,0)
    await db.exec('rollback')
    assert.equal((await sql("select to_regclass('duribun.push_events') ev")).ev,null)
    assert.equal((await sql("select to_regprocedure('public.push_client(text,jsonb)') f")).f,null)
    assert.equal((await ok(A,'state')).status,'active')
    console.log('PASS active lock, 168 hours, restore, no revived events and DDL rollback')
} catch (e) {
    console.error(e.message,e.query?.slice(0,110),e.where??'',e.stack?.split('\n').filter(line=>line.includes('push-events.mjs')))
    process.exitCode=1
} finally {
    await db.close()
}
