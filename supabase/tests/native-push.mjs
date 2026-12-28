// In-memory PostgreSQL only. No credentials, dispatch worker or network.
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'

const db = new PGlite({extensions:{pgcrypto}})
const q = async (sql,params=[]) => (await db.query(sql,params)).rows[0]?.v
const native = (action, args) => q('select public.push_native($1,$2) v',[action,JSON.stringify(args)])
const [a,b,c] = [uuid(),uuid(),uuid()]
const installation='e'.repeat(64)
const binding='a'.repeat(64)
const nonce=uuid(),session=uuid()
const registration={installation,nonce,token:'example_1234567890_1234567890'}
const endpoint='https://example.invalid/'+uuid()
const account={userId:a,session,binding}
const subscribe={...account,installation,nonce,endpoint,kinds:[1,2,3,6]}
const read = name=>readFileSync(new URL(name,import.meta.url),'utf8').replaceAll('\r','')
const total = () => q('select count(*)::int v from duribun.push_subscriptions where recipient=$1',[a])
const as = id=>q("select set_config('test.uid',$1,false) v",[id])
const action = async (id,kind,payload) => {
    await as(id)
    const result=await q('select public.v2($1,$2::jsonb) v',[kind,JSON.stringify({...payload,requestId:uuid()})])
    assert.equal(result.ok,true,kind)
    return result
}
try {
    await db.exec(read('./isolated.sql'))
    await db.exec("set test.uid=''")
    await db.exec('create table auth.sessions(id uuid primary key,user_id uuid references auth.users)')
    for (const file of readdirSync(new URL('../migrations/',import.meta.url)).sort())
        if(file.endsWith('.sql')) await db.exec(read('../migrations/'+file))
    for(const role of ['anon','authenticated','service_role']){
        assert.equal(await q("select has_function_privilege($1,'public.push_native(text,jsonb)','execute') v",[role]),role==='service_role')
        assert.equal(await q("select has_table_privilege($1,'duribun.push_android_pending','select,insert,update,delete') v",[role]),false)
    }
    for(const user of [a,b,c]){
        await q('insert into auth.users(id) values($1)',[user])
        await q("insert into profiles(id,display_name) values($1,'test')",[user])
    }
    const partner={userId:b,session:uuid(),binding}
    await q('insert into auth.sessions values($1,$2),($3,$4)',[session,a,partner.session,b])
    await action(a,'create',{name:'test'})
    const {coupleId,code}=await action(a,'state',{})
    await action(b,'join',{code})
    await q("insert into duribun.push_subscriptions(recipient,endpoint,p256dh,auth) values($1,$2,'key','secret'),($3,'https://example.invalid/other','key','secret')",[a,endpoint,b])
    assert.deepEqual(await native('nativeSubscribe',subscribe),{pending:true})
    assert.deepEqual(await native('prepare',registration),{ok:true})
    await db.exec("update duribun.push_android_pending set expires=now()-interval '1 minute'")
    assert.deepEqual(await native('nativeSubscribe',subscribe),{pending:true})
    await native('prepare',registration)
    assert.deepEqual(await native('nativeSubscribe',{...subscribe,nonce:uuid()}),{pending:true})
    assert.ok((await native('nativeSubscribe',{...subscribe,userId:c})).error)
    assert.ok((await native('nativeSubscribe',{...subscribe,kinds:[4]})).error)
    assert.ok((await native('nativeSubscribe',{...subscribe,kinds:[5]})).error)
    assert.equal(await total(),1)
    assert.equal(await q('select endpoint v from duribun.push_subscriptions where recipient=$1',[a]),endpoint)
    const {deviceId}=await native('nativeSubscribe',subscribe)
    assert.ok(deviceId)
    assert.equal(await total(),1)
    assert.deepEqual(await native('nativeSubscribe',subscribe),{pending:true})
    assert.deepEqual(await native('nativeState',account),{deviceId})
    assert.deepEqual(await native('nativeState',{...account,binding:'b'.repeat(64)}),{})
    assert.deepEqual(await native('nativeState',{...account,installation:'c'.repeat(64)}),{})
    assert.equal(await q('select count(*)::int v from duribun.push_subscriptions'),2)
    // Evaluate ordinary delivery before and during quiet hours without changing
    // the production clock. The unmodified migration was applied above.
    await db.exec('begin')
    const currentNative=await q("select pg_get_functiondef('public.push_native(text,jsonb)'::regprocedure) v")
    await db.exec(currentNative
        .replace('now_at timestamptz := clock_timestamp()', "now_at timestamptz := current_setting('test.display_at')::timestamptz"))
    const pick = await action(a,'register',{kind:'candidate',name:'fixture',category:'cafe',address:'서울'})
    await action(b,'interest',{id:pick.id,value:true})
    const ordinary = await q("insert into duribun.push_dispatch(recipient,space,kind,claimed_at,local_day,device_ids) values($1,$2,1,'2027-01-01 21:58+09','2027-01-01',array[$3]::uuid[]) returning id v",[a,coupleId,deviceId])
    await q('update duribun.push_events set dispatch_id=$1 where recipient=$2 and kind=1 and target=$3',[ordinary,a,pick.id])
    const open = () => native('display',{installation,id:ordinary,device:deviceId})
    await db.exec("set local test.display_at='2027-01-01 21:59+09'")
    assert.deepEqual(await open(),{kind:1,count:1,anniversary:null,anniversaryToday:false})
    await db.exec("set local test.display_at='2027-01-01 22:00+09'")
    assert.deepEqual(await open(),{})
    const midnight=await q("insert into duribun.push_dispatch(recipient,space,kind,claimed_at,local_day,device_ids,anniversary,anniversary_today) values($1,$2,6,'2027-01-02 00:00+09','2027-01-02',array[$3]::uuid[],1,true) returning id v",[a,coupleId,deviceId])
    const showMidnight=()=>native('display',{installation,id:midnight,device:deviceId})
    await db.exec("set local test.display_at='2027-01-02 00:01+09'")
    assert.deepEqual(await showMidnight(),{kind:6,count:1,anniversary:1,anniversaryToday:true})
    await db.exec("set local test.display_at='2027-01-02 00:06+09'")
    assert.deepEqual(await showMidnight(),{})
    await db.exec("set local test.display_at='2027-01-01 21:59+09'")
    await q('update duribun.push_events set read_at=now() where dispatch_id=$1',[ordinary])
    assert.deepEqual(await open(),{})
    await db.exec('rollback')
    const dispatch = () => q("insert into duribun.push_dispatch(recipient,space,kind,claimed_at,local_day,device_ids) values($1,$2,7,now(),current_date,array[$3]::uuid[]) returning id v",[a,coupleId,deviceId])
    const id=await dispatch()
    const display = {installation,device:deviceId,id}
    assert.deepEqual(await native('display',display),{kind:7,count:1,anniversary:null,anniversaryToday:false})
    assert.deepEqual(await native('display',{...display,id:uuid()}),{})
    assert.deepEqual(await native('display',{...display,device:uuid()}),{})
    assert.deepEqual(await native('display',{...display,installation:'f'.repeat(64)}),{})
    assert.ok((await native('nativeSettings',{...account,kinds:[5],enabled:true})).error)
    await native('nativeSettings',{...account,kinds:[6],enabled:false})
    assert.deepEqual(await native('display',display),{})
    assert.deepEqual(await native('nativeState',account),{deviceId})
    await native('nativeSettings',{...account,kinds:[6],enabled:true})
    assert.equal((await native('display',display)).kind,7)
    await db.exec("update duribun.push_dispatch set claimed_at=now()-interval '61 minutes'")
    assert.deepEqual(await native('display',display),{})
    await db.exec('update duribun.push_dispatch set claimed_at=now()')
    await q('delete from auth.sessions where id=$1',[session])
    assert.deepEqual(await native('display',display),{})
    await q('insert into auth.sessions values($1,$2)',[session,a])
    assert.equal((await native('display',display)).kind,7)
    await native('refresh',{installation,token:registration.token+'-new'})
    assert.deepEqual(await native('display',display),{})
    assert.notEqual((await native('nativeState',account)).deviceId,deviceId)
    assert.deepEqual(await native('nativeState',partner),{})
    assert.equal(await total(),0)
    await native('refresh',registration)
    assert.equal(await total(),0)
    await native('prepare',registration)
    await native('nativeSubscribe',subscribe)
    assert.equal(await total(),1)
    await native('nativeDetach',{binding})
    assert.equal(await total(),0)
    await native('prepare',registration)
    await native('nativeSubscribe',subscribe)
    await q('delete from auth.sessions where id=$1',[session])
    await q('select public.push_claim(1) v')
    assert.equal(await total(),0)
    console.log('PASS native pairing, permissions, migration, display, session, refresh, detach')
} catch (err) {
    console.error(err.message,err.where,err.stack?.split('\n').slice(-3))
    process.exitCode=1
} finally {await db.close()}
