import assert from 'node:assert/strict'
import { createHash, randomUUID as uuid } from 'node:crypto'

const delivery=token=>createHash('sha256').update(token).digest('hex')

// Use the disposable v2.mjs database, never a linked instance.
export async function verifyJournalDelivery(migration,{db,sql,A,B,E,as,ok}) {
    await db.exec('begin; savepoint before_delivery')
    await db.exec(migration)
    for(const role of ['authenticated','anon','service_role']){
        const {exposed,signal}=await sql(`select has_table_privilege($1,'duribun.journal_delivery',
          'select,insert,update,delete') or has_function_privilege($1,'duribun.broadcast_journal()','execute') exposed,
          has_function_privilege($1,'public.journal_signal(uuid,text,text)','execute') signal`,[role])
        assert.equal(exposed,false)
        assert.equal(signal,role==='authenticated')
    }
    await as(A)
    await ok('create',{name:'fixture'})
    const {coupleId,code}=await ok('state')
    const signal=async (key,kind,space=coupleId)=>(await sql(
        'select public.journal_signal($1,$2,$3) sent',[space,key,kind])).sent
    const history=async ()=>(await db.query(
        'select event,payload,private from realtime.messages where topic=$1',['journal:'+coupleId])).rows
    await as(B)
    const join=uuid()
    await ok('join',{code,requestId:join})
    assert.equal(await signal(delivery(join),'ack'),false)
    await as(A)
    assert.equal(await signal(delivery(join),'ack'),true)
    const requestId=uuid()
    const input={requestId,kind:'candidate',category:'cafe',name:'private',address:'private'}
    const {id}=await ok('register',input)
    assert.equal((await ok('register',input)).id,id)
    const key=delivery(requestId)
    await db.exec('reset role')
    const event={event:'changed',payload:{kind:'picks',id,delivery:key},private:true}
    const applied={event:'applied',payload:{delivery:key},private:true}
    const log=async()=> (await history()).filter(row=>row.payload.delivery===key)
    assert.deepEqual(await log(),[event])
    await as(E)
    assert.equal(await signal(key,'retry'),false)
    assert.equal(await signal(key,'ack'),false)
    await as(B)
    assert.equal(await signal(key,'retry'),false)
    // A reused request ID from another actor cannot take over A's envelope.
    await ok('interest',{id,requestId,value:true})
    assert.equal(await signal(key,'retry'),false)
    await as(A)
    assert.equal(await signal(key,'ack'),false)
    assert.equal(await signal(key,'retry',uuid()),false)
    assert.equal(await signal(requestId,'retry'),false)
    assert.equal(await signal(key,'fork'),false)
    assert.equal(await signal(key,null),false)
    assert.equal(await signal(null,'ack'),false)
    const second=uuid()
    await ok('interest',{id,requestId:second,value:false})
    for(let i=0;i<6;i++){
        await as(A)
        assert.equal(await signal(key,'retry'),i<3)
        await as(B)
        assert.equal(await signal(key,'ack'),i<5)
    }
    assert.equal(await signal(delivery(second),'ack'),true)
    await db.exec('reset role')
    assert.deepEqual((await log()).filter(m=>m.event==='changed'),Array(4).fill(event))
    assert.deepEqual((await log()).filter(m=>m.event==='applied'),Array(5).fill(applied))
    await sql('update duribun.journal_delivery set expires_at=clock_timestamp() where space=$1',[coupleId])
    await as(A)
    assert.equal(await signal(delivery(second),'retry'),false)
    await as(B)
    assert.equal(await signal(delivery(second),'ack'),false)
    const profile=uuid()
    await ok('profile',{displayName:'profile',requestId:profile})
    await db.exec('reset role;set constraints journal_profile immediate')
    assert.equal((await history()).filter(({payload})=>payload.delivery===delivery(profile)).length,1)
    assert.equal((await history()).filter(({payload})=>payload.kind==='state'&&!payload.delivery).length,1)
    await sql("update public.profiles set display_name='direct' where id=$1",[A])
    assert.equal((await history()).filter(({payload})=>payload.kind==='state'&&!payload.delivery).length,2)
    assert.equal((await sql('select count(*)::int n from duribun.journal_delivery where space=$1',[coupleId])).n,1)
    await as(A)
    await db.exec("set local test.realtime_down='on'")
    const disconnect=uuid()
    await ok('disconnect',{coupleId,requestId:disconnect})
    await db.exec("set local test.realtime_down='off'")
    assert.equal(await signal(delivery(disconnect),'retry'),true)
    assert.equal(await signal(delivery(profile),'ack'),false)
    await as(B)
    assert.equal(await signal(delivery(disconnect),'ack'),true)
    const restore=uuid()
    await ok('restore',{coupleId,requestId:restore})
    assert.equal(await signal(delivery(disconnect),'ack'),false)
    assert.equal(await signal(delivery(restore),'retry'),true)
    await as(A)
    assert.equal(await signal(delivery(restore),'ack'),true)
    await db.exec('reset role')
    await sql('delete from public.couples where id=$1',[coupleId])
    assert.equal((await sql('select count(*)::int n from duribun.journal_delivery where space=$1',[coupleId])).n,0)
    await db.exec('rollback to before_delivery')
    assert.equal((await sql("select to_regclass('duribun.journal_delivery') f")).f,null)
    await db.exec('rollback')
    console.log('PASS journal ACK, bounded retry, parallel messages, profile fallback, expiry, outage, restore and rollback')
}
