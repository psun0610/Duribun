// PUSH-04 policy v1.3. Only an in-memory PGlite database, no external service.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const db = new PGlite({extensions:{pgcrypto}})
const query = async (s, p=[]) => (await db.query(s,p)).rows[0]
const read = name => readFileSync(new URL(name,import.meta.url),'utf8').replaceAll('\r','')
const migration='20270114000000_push_no_proposals.sql'
try {
    await db.exec(read('./isolated.sql'))
    await db.exec("set test.uid=''")
    for(const name of readdirSync(new URL('../migrations/',import.meta.url)).sort()) {
        if (name.endsWith('.sql') && name<migration)
            await db.exec(read('../migrations/'+name))
    }
    await db.exec('begin')
    const [A,B,other]=[uuid(),uuid(),uuid()]
    const q=async (s,p=[]) => (await query(s,p)).v
    const actor=who=>q("select set_config('test.uid',$1,true) v",[who])
    const at=async t=>q("select set_config('test.at',$1,true) v",[stamp(t)])
    const stamp=t=>'2025-02-'+(t.startsWith('+')?'12':'11')+'T'+t.replace('+','')+':00+09:00'
    const act=async (who,action,input={})=>{
        await actor(who)
        const result=await q('select public.v2($1,$2::jsonb) v',[action,JSON.stringify({requestId:uuid(),...input})])
        assert.equal(result.ok,true,action+' '+JSON.stringify(result))
        return result
    }
    const push=async (who,action,input={})=>{
        await actor(who)
        return q('select public.push_client($1,$2::jsonb) v',[action,JSON.stringify(input)])
    }
    const checkGrants=async (role,reminders='push_evening')=>{
        for(const name of ['public.push_claim(integer)','public.push_finish(uuid,boolean,uuid[])',
            'duribun.push_open(uuid,uuid)','duribun.push_due()','duribun.take_push(timestamptz,integer)']){
            assert.equal(await q("select has_function_privilege($1,$2,'execute') v",[role,name]),
                role==='service_role' && name.startsWith('public.'))
        }
        assert.equal(await q("select has_function_privilege($1,'public.push_client(text,jsonb)','execute') v",[role]),role==='authenticated')
        for(const table of ['push_dispatch',reminders,'push_events','push_settings']){
            assert.equal(await q("select has_table_privilege($1,$2,'select,insert,update,delete') v",[role,'duribun.'+table]),false)
        }
    }
    for(const id of [A,B,other]){
        await query('insert into auth.users values ($1)',[id])
        await query("insert into profiles(id,display_name) values ($1,'fixture')",[id])
    }
    await act(A,'create',{name:'fixture'})
    const {coupleId,code}=await act(A,'state')
    await act(B,'join',{code})
    for(const who of [A,B]){
        await push(who,'settings',{enabled:true,kinds:[1,2,3,4]})
        await query(`insert into duribun.push_subscriptions(recipient,endpoint,p256dh,auth,updated_at)
          values($1,$2,'fixture','fixture','2024-01-01')`,[who,'https://example.invalid/'+uuid()])
    }
    // Only the event timestamps in this disposable DB use the scenario clock.
    // The event triggers, access checks, v2 mutations and scheduler are unmodified.
    await db.exec(`
      create function mock_clock() returns trigger language plpgsql as $$
      begin new.created_at:=coalesce(nullif(current_setting('test.at',true),'')::timestamptz,new.created_at); return new; end $$;
      create trigger a_clock before insert on duribun.push_events for each row when (new.kind<>6) execute function mock_clock();
      savepoint initial
    `)
    const fresh=()=>db.exec('rollback to initial')
    const all=()=>push(A,'settings',{enabled:true,kinds:[1,2,3,6]})
    const create=async (who,kind)=>(await act(who,'register',{kind,name:uuid().slice(0,15),category:'cafe',address:'서울'})).id
    const pick=async t=>{
        await at(t)
        const id=await create(A,'candidate')
        await act(B,'interest',{id,value:true})
        return id
    }
    const candidate=async t=>{await at(t);return create(B,'candidate')}
    const review=async (who,id)=>{
        const {place,tags}=await act(who,'detail',{id})
        const metrics=['커피맛','디저트','분위기','좌석편의','만족도'].map(label=>({label,score:4}))
        await act(who,'review',{id,version:place.version,metrics,comment:'private',tagIds:[tags[0].id]})
    }
    const first=async t=>{
        await at(t)
        const id=await create(B,'visited')
        await review(B,id)
        return id
    }
    const opened=async t=>{
        await at(t)
        const id=await create(A,'visited')
        await review(A,id)
        await review(B,id)
        return id
    }
    const proposal=async (t,revision=0)=>{
        await at(t)
        await act(B,'proposePet',{coupleId,revision,name:'두리',species:'cat'})
    }
    const anniversary=async (startedOn='2024-02-12',revision=0)=>
        act(B,'pairSettings',{coupleId,revision,name:'fixture',startedOn})
    const readTargets=async ids=>{
        const events=(await push(A,'state')).unread.filter(e=>ids.includes(e.target))
        assert.equal(events.length,ids.length)
        await push(A,'read',{ids:events.map(e=>e.id)})
    }
    const claim=t=>q('select duribun.take_push($1,20) v',[stamp(t)])
    const finish=(batch,sent=true,expired=[])=>q('select public.push_finish($1,$2,$3) v',[batch.id,sent,expired])
    const tick=async (t,...kinds)=>{
        const out=await claim(t)
        assert.deepEqual(out.map(b=>b.kind),kinds,t+' '+JSON.stringify(out.map(b=>b.kind)))
        assert.deepEqual(await claim(t),[])
        for(const batch of out) {
            assert.equal(batch.userId,A)
            assert.equal(batch.coupleId,coupleId)
            assert.equal((await push(A,'open',{id:batch.id})).kind,batch.kind)
            assert.deepEqual(await push(B,'open',{id:batch.id}),{})
            assert.deepEqual(await push(other,'open',{id:batch.id}),{})
            assert.equal(await finish(batch),true)
            assert.equal(await finish(batch,false),false)
        }
        return out[0]
    }
    // Exercise the migration on existing v1.1 data, including a sent 04, an
    // unread re-proposal and a separate active reservation that must survive.
    await push(A,'settings',{enabled:true,kinds:[1,3,4,6]})
    await proposal('10:00')
    const prior=await tick('10:05',4)
    await proposal('10:10',1)
    await pick('10:21')
    await db.exec('savepoint before_upgrade')
    await db.exec(read('../migrations/'+migration))
    for (const role of ['anon','authenticated','service_role']) await checkGrants(role)
    assert.deepEqual((await push(A,'state')).kinds,[1,3,6])
    assert.deepEqual((await push(B,'state')).kinds,[1,2,3])
    assert.deepEqual((await push(other,'state')).kinds,[1,2,3])
    assert.equal(await q('select duribun.push_enabled($1,4) v',[A]),false)
    assert.deepEqual(await push(A,'open',{id:prior.id}),{})
    assert.equal((await push(A,'settings',{enabled:true,kinds:[4]})).error,'invalid')
    assert.equal(await q('select count(*)::int v from duribun.push_events where kind=4'),0)
    assert.equal(await q('select count(*)::int v from duribun.push_dispatch where kind=4'),0)
    assert.equal(await q("select to_regprocedure('duribun.push_pair_change()') v"),null)
    await tick('10:26',1)
    await proposal('11:00',2)
    await tick('11:05')
    await act(A,'acceptPet',{coupleId,revision:3})
    assert.equal(await q('select accepted v from duribun.pair_settings where space=$1',[coupleId]),true)
    await db.exec('rollback to before_upgrade')
    assert.deepEqual((await push(A,'state')).kinds,[1,3,4,6])
    assert.equal(await q('select count(*)::int v from duribun.push_dispatch where kind=4'),1)
    assert.notEqual(await q("select to_regprocedure('duribun.push_pair_change()') v"),null)
    await fresh()
    await db.exec(read('../migrations/'+migration))
    await db.exec('savepoint initial')
    console.log('PASS v1.2 upgrade, grants, removed 04, preserved pet and preferences, rollback')

    // Upgrade mixed and single-option accounts with a pending 05 and a sent 01.
    await db.exec('create table auth.sessions(id uuid primary key,user_id uuid references auth.users)')
    const later=readdirSync(new URL('../migrations/',import.meta.url)).sort().filter(f=>f.endsWith('.sql') && f>migration)
    for (const name of later.filter(f=>f<'20270122')) await db.exec(read('../migrations/'+name))
    const upgrade=async()=>{
        for (const name of later.filter(f=>f>='20270122')) await db.exec(read('../migrations/'+name))
    }
    await db.exec('savepoint v12')
    await push(A,'settings',{enabled:true,kinds:[1,5,6]})
    await push(B,'settings',{enabled:true,kinds:[5]})
    const oldPlace=await candidate('09:00')
    await pick('09:10'); await tick('09:15',1)
    await upgrade()
    assert.deepEqual((await push(A,'state')).kinds,[1,6])
    assert.equal((await push(B,'state')).enabled,false)
    assert.deepEqual((await push(B,'state')).kinds,[])
    assert.equal((await push(A,'settings',{enabled:true,kinds:[5]})).error,'invalid')
    assert.ok((await push(A,'state')).unread.some(e=>e.kind===5 && e.target===oldPlace))
    await pick('10:00'); await tick('10:05',1)
    await tick('19:00')
    await db.exec('rollback to v12')
    assert.notEqual(await q("select to_regclass('duribun.push_dispatch_day') v"),null)
    await upgrade()
    for (const role of ['anon','authenticated','service_role']) await checkGrants(role,'push_reminder_checks')
    await db.exec('savepoint initial')
    console.log('PASS v1.3 upgrade, legacy 05 settings, existing dispatch, grants and rollback')

    // 1. New activity can repeat on the same day across multiple devices.
    await query(`insert into duribun.push_subscriptions(recipient,endpoint,p256dh,auth,updated_at)
        values($1,'https://example.invalid/second','key','auth','2024-01-01')`,[A])
    const firstPick=await pick('10:00')
    await tick('10:04')
    const one=await tick('10:05',1)
    assert.deepEqual(one.targets,[firstPick])
    assert.equal(one.devices.length,2)
    await pick('11:00')
    await tick('11:05',1)
    await pick('+10:00')
    await tick('+10:05',1)

    // 2 and 3. Each new window can notify. Two independent anniversary slots.
    for(const optional of [false,true]) {
        await fresh()
        if(optional) {await all(); await anniversary()}
        await pick('10:00'); await tick('10:05',1)
        await first('13:00'); await tick('13:05',2)
        await first('15:00'); await tick('15:05',2)
        await candidate('18:30')
        if(optional) {
            const evening=await tick('19:00',6)
            assert.equal(evening.anniversary,1)
            assert.equal(evening.anniversaryToday,false)
        }
        else await tick('19:00')
        await opened('21:00'); await tick('21:05',3)
        await tick('23:59')
        if (optional) {
            const midnight=await tick('+00:00',6)
            assert.equal(midnight.anniversary,1)
            assert.equal(midnight.anniversaryToday,true)
            assert.equal((await push(A,'open',{id:midnight.id})).anniversaryToday,true)
        } else await tick('+00:00')
        await tick('+00:01')
        assert.equal(await q('select count(*)::int v from duribun.push_dispatch where sent'),optional?6:4)
    }

    // 4 and 5. Independent non-extending windows, including coincident deadlines.
    await fresh()
    await pick('10:00'); await opened('10:02'); await tick('10:05',1); await tick('10:07',3)
    await pick('11:00'); await tick('11:05',1)
    await fresh()
    await opened('10:00'); await tick('10:05',3)
    await opened('12:00'); await pick('12:02'); await tick('12:05',3); await tick('12:07',1)
    await opened('14:00'); await pick('14:00'); await first('14:00'); await tick('14:05',3,2,1)

    // 6. Joint pick and first review both arrive.
    await fresh()
    await pick('10:00'); await first('10:01'); await tick('10:05',1)
    await tick('10:06',2)
    const next=await first('11:00')
    assert.deepEqual((await tick('11:05',2)).targets,[next])

    // 7. New places still have in-app unread markers but never create jobs.
    await fresh()
    await all()
    const places=[]
    for(let i=0;i<8;i++) places.push(await candidate('11:00'))
    await readTargets(places.slice(0,3))
    await tick('18:59')
    await tick('19:00')
    assert.equal((await push(A,'state')).unread.filter(e=>e.kind===5).length,5)
    assert.equal(await q('select count(*)::int v from duribun.push_events where kind=5 and due_at is not null'),0)
    await tick('+19:00')

    // 8. An overlapping activity never suppresses the anniversary.
    await fresh()
    await all(); await anniversary(); await candidate('15:00')
    await pick('18:58'); await tick('19:00',6); await tick('19:03',1)
    await tick('19:04')
    await push(A,'settings',{enabled:true,kinds:[1,2,3]})
    await tick('+00:00')

    // 9. First review must not be delivered once both have submitted.
    await fresh()
    const id=await first('12:00')
    await at('12:03'); await review(A,id)
    await tick('12:05')
    const [unlocked]=await claim('12:08')
    assert.equal(unlocked.kind,3)
    assert.equal(unlocked.userId,B)

    // 10 and 11. Bedtime boundary and morning digest do not suppress later arrivals.
    for(const read of [true,false]){
        await fresh()
        const visits=[await opened('21:58'),await opened('23:00')]
        await tick('22:03'); await tick('+08:00')
        if(read) {await readTargets(visits);await tick('+09:00')}
        else {
            assert.equal((await tick('+09:00',3)).count,2)
            await opened('+14:20'); await pick('+14:21'); await tick('+14:25',3); await tick('+14:26',1)
        }
    }

    // 12. Connection changes bypass nighttime restrictions.
    await fresh()
    await at('22:10'); await act(B,'disconnect',{coupleId})
    const event=(await push(A,'state')).unread.find(e=>e.kind===7)
    await push(A,'read',{ids:[event.id]})
    const request=await tick('22:10',7)
    await at('22:20'); await act(B,'restore',{coupleId}); await tick('22:20',7)
    assert.equal((await push(A,'open',{id:request.id})).kind,7)
    console.log('PASS PUSH-01 section 4, 12 scenarios')

    // Proposals, re-proposals and acceptance do not start or suppress a batch.
    await fresh()
    await all(); await anniversary()
    await proposal('18:56',1); await proposal('18:58',2)
    assert.equal((await tick('19:00',6)).anniversary,1)
    await tick('19:01')
    await act(A,'acceptPet',{coupleId,revision:3})
    const inbox=async who=>{
        await actor(who)
        return q('select public.notification_inbox($1) v',[coupleId])
    }
    assert.deepEqual((await push(A,'state')).unread.map(e=>e.kind),[6])
    assert.equal((await inbox(A))[0].milestoneDay,'2025-02-12')
    await at('+00:00'); await tick('+00:00',6)
    assert.deepEqual((await inbox(A)).map(e=>e.revision),[1,1])
    await fresh()
    await at('09:00')
    await anniversary()
    await anniversary('2024-02-10',1)
    await actor(B)
    for(let i=0;i<2;i++) await query("update profiles set display_name='changed',avatar_url='https://example.invalid/photo' where id=$1",[B])
    const updates=await inbox(A)
    assert.deepEqual(updates.map(e=>e.kind).sort((a,b)=>a-b),[8,9,10])
    assert.equal(updates.find(e=>e.kind===9).changedName,'changed')
    assert.equal(JSON.stringify(updates).includes('example.invalid'),false)
    assert.deepEqual(await inbox(other),[])
    assert.deepEqual(await inbox(B),[])
    assert.equal(await q('select count(*)::int v from duribun.push_events where kind>=8 and due_at is not null'),0)
    await push(A,'read',{ids:updates.map(e=>e.id)})
    assert.ok((await inbox(A)).every(e=>e.read))
    await tick('09:05')
    console.log('PASS profile, pair date, private recipient, read, no extra delivery, two reminder slots')
    // Only the selected visit loses its marker. Opening the group does not
    // imply reading all its entries; disabling all does not erase preferences.
    await fresh()
    const newlyOpened=[await opened('10:00'),await opened('10:04')]
    const group=await tick('10:05',3)
    const unread=async()=>(await push(A,'state')).unread.filter(e=>e.kind===3).map(e=>e.target)
    assert.equal(group.count,2)
    assert.equal((await unread()).length,2)
    await readTargets(newlyOpened.slice(0,1))
    assert.deepEqual(await unread(),newlyOpened.slice(1))
    for(const enabled of [true,false,true]) {
        const state=await push(A,'settings',{enabled,kinds:[6]})
        assert.deepEqual(state.kinds,[6])
        assert.equal(state.enabled,enabled)
    }
    await first('11:00'); await tick('11:05')
    await anniversary()
    assert.equal((await tick('19:00',6)).anniversary,1)
    await fresh()
    const ignored=await first('11:00')
    await readTargets([ignored])
    await tick('11:05')
    const targets=[await first('12:00'),await first('12:04')]
    assert.deepEqual((await tick('12:05',2)).targets.sort(),targets.sort())

    // Removing the item or turning notifications off invalidates delivery.
    await fresh()
    const cancelled=await pick('09:00')
    await act(B,'interest',{id:cancelled,value:false})
    await tick('09:05')
    const accepted=await pick('09:20')
    const delivered=await tick('09:25',1)
    await act(B,'interest',{id:accepted,value:false})
    assert.deepEqual(await push(A,'open',{id:delivered.id}),{})
    await first('11:00')
    await push(A,'settings',{enabled:false,kinds:[1,2,3,6]})
    await tick('11:05')
    await at('11:20'); await act(B,'disconnect',{coupleId})
    await tick('11:20')

    // Restoration cancels previous work. Urgent transitions are independent.
    await fresh()
    await pick('10:00')
    await at('10:01'); await act(B,'disconnect',{coupleId})
    await at('10:02'); await act(B,'restore',{coupleId})
    await tick('10:02',7,7)
    assert.deepEqual((await inbox(A)).filter(e=>e.kind===7).map(e=>e.revision),[2,1])
    await pick('10:03'); await tick('10:05'); await tick('10:08',1)

    // Campaign window, privacy and first 100 days (day one is the start).
    await fresh()
    await all(); await anniversary('2024-11-05')
    assert.equal((await tick('19:00',6)).anniversary,0)
    const hundred=await tick('+00:00',6)
    assert.equal(hundred.anniversary,0)
    assert.equal(hundred.anniversaryToday,true)
    await anniversary('2024-11-06',1)
    await tick('+19:00')
    await fresh()
    await all(); await anniversary()
    await push(A,'view',{kind:6,active:true})
    await tick('19:00')
    await push(A,'view',{kind:6,active:false})
    await tick('19:01')
    await fresh()
    await all()
    await candidate('19:01')
    await candidate('22:00')
    await candidate('+08:59')
    await candidate('+09:00')
    await tick('+19:00')

    // The 21:59 deadline can miss the tick at 21:59 and must not wake a user.
    await fresh()
    await opened('21:54'); await tick('22:00')
    await tick('+09:00',3)
    await fresh()
    await first('21:55'); await pick('22:00'); await first('+08:59')
    await tick('+09:00')

    // Never resend failed events. New events remain independent.
    // An expired response must not unlink a subscription refreshed in flight.
    await fresh()
    await pick('10:00')
    const [attempt]=await claim('10:05')
    const device=attempt.devices[0].id
    const foreign=await q('select id v from duribun.push_subscriptions where recipient=$1',[B])
    await query("update duribun.push_subscriptions set updated_at='2025-03-01' where id=$1",[device])
    assert.equal(await finish(attempt,false,[device,foreign]),true)
    assert.equal(await q('select count(*)::int v from duribun.push_subscriptions'),2)
    await tick('10:06')
    await pick('11:00')
    await tick('11:05',1)
    await fresh()
    await first('10:00')
    const [expired]=await claim('10:05')
    await finish(expired,false,[expired.devices[0].id,foreign])
    assert.deepEqual((await db.query('select recipient from duribun.push_subscriptions')).rows,[{recipient:B}])
    // The service can call only the two public worker entrypoints.
    await db.exec('set role service_role')
    assert.deepEqual(await q('select public.push_claim() v'),[])
    assert.equal(await finish(expired),false)
    await db.exec('reset role; rollback')
    assert.notEqual(await q("select to_regprocedure('duribun.push_pair_change()') v"),null)
    console.log('PASS PUSH-01 settings, deadlines, multi-device, expiry, membership, status, privacy, rollback')

} catch(e) { console.error(e.message,e.where,e.position,e.detail,e.stack?.split('\n').slice(-4)); process.exitCode=1 } finally {await db.close()}
