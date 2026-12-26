// Runs only inside the disposable PostgreSQL fixture created by v2.mjs.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

export async function verifyDelivery(migration,{db,sql,A,B,E,as,ok,fails}) {
    await db.exec('begin')
    await as(A)
    await ok('create',{name:'fixture'})
    const {coupleId,code}=await ok('state')
    await as(B)
    await ok('join',{code})
    const outfit={coupleId,item:'none',pose:'none'}
    const growth=async ()=>(await ok('state')).growth
    const signal=async (version,kind,space=coupleId)=>(await sql(
        'select public.wardrobe_signal($1,$2,$3) sent',[space,version,kind])).sent
    const topic='journal:'+coupleId
    const history=async ()=>(await db.query(
        'select event,payload,private from realtime.messages where topic=$1',[topic])).rows
    await ok('equip',{...outfit,revision:0})
    const old=await growth()
    await db.exec('reset role; savepoint old_app')
    await db.exec(migration)
    for (const role of ['authenticated','anon','service_role']) {
        const {exposed,can_signal}=await sql(`select has_table_privilege($1,'duribun.wardrobe_delivery',
          'select,insert,update,delete') or has_function_privilege($1,'duribun.broadcast_wardrobe()','execute') exposed,
          has_function_privilege($1,'public.wardrobe_signal(uuid,integer,text)','execute') can_signal`,[role])
        assert.equal(exposed,false)
        assert.equal(can_signal,role==='authenticated')
    }
    await as(A)
    assert.deepEqual(await growth(),old)
    assert.equal(await signal(old.revision,'ack'),false)
    const input={...outfit,requestId:uuid(),reaction:'spin',revision:old.revision}
    await ok('equip',input)
    await ok('equip',input)
    const saved=await growth()
    const revision=old.revision+1
    assert.equal(saved.revision,revision)
    await fails('equip',{...input,requestId:uuid()},'conflict')
    assert.equal(await signal(revision,'ack'),false)
    assert.equal(await signal(revision,'retry',uuid()),false)
    assert.equal(await signal(revision+1,'retry'),false)
    assert.equal(await signal(revision,'changed'),false)
    assert.equal(await signal(revision,null),false)
    await as(E)
    assert.equal(await signal(revision,'ack'),false)
    assert.equal(await signal(revision,'retry'),false)
    await as(B)
    assert.equal(await signal(revision,'retry'),false)
    await db.exec('reset role')
    const changed={event:'changed',private:true,payload:{kind:'state',revision}}
    const applied={event:'applied',private:true,payload:{revision}}
    assert.deepEqual((await history()).filter(m=>m.payload.revision),[changed])

    // Resend after a dropped ACK and verify that only notifications are repeated.
    for (let i=0;i<6;i++) {
        await as(B)
        assert.equal(await signal(revision,'ack'),i<5)
        await as(A)
        assert.equal(await signal(revision,'retry'),i<3)
    }
    assert.deepEqual(await growth(),saved)
    await db.exec('reset role')
    const sent=(await history()).filter(m=>m.payload.revision)
    assert.deepEqual(sent.filter(m=>m.event==='changed'),Array(4).fill(changed))
    assert.deepEqual(sent.filter(m=>m.event==='applied'),Array(5).fill(applied))

    // Make a snack available independent of the test machine's date and time.
    await db.exec(`create or replace function duribun.snack_at(space_id uuid,monday date)
        returns timestamptz language sql immutable set search_path='' as $$
        select '-infinity'::timestamptz $$`)
    await as(B)
    await ok('register',{kind:'visited',name:'fixture',address:'서울',category:'cafe',date:'2024-01-01'})
    const start=await growth()
    await db.exec("set local test.realtime_down='on'")
    const eat={requestId:uuid(),coupleId,revision:start.revision}
    await ok('snack',eat)
    await ok('snack',eat)
    const after=await growth()
    assert.equal(after.revision,start.revision+1)
    assert.equal(after.xp,start.xp+2)
    await db.exec("set local test.realtime_down='off'")
    assert.equal(await signal(after.revision,'retry'),true)
    await as(A)
    assert.equal(await signal(after.revision,'ack'),true)
    await ok('disconnect',{coupleId})
    assert.equal(await signal(after.revision,'ack'),false)
    await as(B)
    assert.equal(await signal(after.revision,'retry'),false)
    await ok('restore',{coupleId})
    await db.exec('reset role')
    assert.deepEqual((await history()).filter(m=>m.payload.revision===after.revision),
        [{...changed,payload:{kind:'state',revision:after.revision}},{...applied,payload:{revision:after.revision}}])
    await sql('update duribun.wardrobe_delivery set expires_at=clock_timestamp() where space=$1',[coupleId])
    await as(B)
    assert.equal(await signal(after.revision,'retry'),false)
    await as(A)
    assert.equal(await signal(after.revision,'ack'),false)
    await db.exec('reset role')
    await sql('delete from public.couples where id=$1',[coupleId])
    assert.equal((await sql('select count(*)::int n from duribun.wardrobe_delivery where space=$1',[coupleId])).n,0)
    await db.exec('rollback to old_app')
    assert.equal((await sql("select to_regclass('duribun.wardrobe_delivery') f")).f,null)
    await as(A)
    assert.deepEqual(await growth(),old)
    await db.exec('reset role; rollback')
    console.log('PASS private wardrobe ACK, retry, authorization, expiry, outage, snack, replay and rollback')
}
