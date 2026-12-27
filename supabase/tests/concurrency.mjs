// Windows only. Creates a new, isolated, loopback-only cluster per run.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID as uuid } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { basename } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import pg from './.pg/node_modules/pg/lib/index.js'

const cwd = fileURLToPath(new URL('./.pg/', import.meta.url))
const cluster = basename(mkdtempSync(cwd+'data-'))
const host = '127.0.0.1'
const password = uuid()
const socket = createServer()
await new Promise(resolve=>socket.listen(0,host,resolve))
const port = socket.address().port
await new Promise(resolve=>socket.close(resolve))
const env = Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^PG/i.test(k)))
const run = (exe,...args)=>execFileSync(cwd+'node_modules/@embedded-postgres/windows-x64/native/bin/'+exe+'.exe',args,
    {cwd,env,stdio:exe==='initdb'?'pipe':'ignore',windowsHide:true,timeout:30000,encoding:'utf8'})
writeFileSync(cwd+cluster+'.pw',password+'\n',{flag:'wx'})
try {
    run('initdb','--no-sync','-D',cluster,'-U','postgres','-A','scram-sha-256','--pwfile='+cluster+'.pw','--locale=C','-E','SQL_ASCII')
} finally { unlinkSync(cwd+cluster+'.pw') }

const clients=[]
async function connect(database='fixture'){
    const db=new pg.Client({host,port,user:'postgres',password,database,ssl:false,
        connectionTimeoutMillis:5000,statement_timeout:10000})
    await db.connect()
    clients.push(db)
    return db
}
const file = name=>readFileSync(new URL(name,import.meta.url),'utf8')
const as = (db,id)=>db.query("set role authenticated; set test.uid='"+id+"'")
const rpc = async (db,act,input={})=>(await db.query('select v2($1,$2) as result',
    [act,{requestId:uuid(),...input}])).rows[0].result
async function ok(...args) {
    const result=await rpc(...args)
    assert.equal(result.ok,true,args[1]+': '+JSON.stringify(result))
    return result
}

try {
    run('pg_ctl','-D',cluster,'-l',cluster+'.log','-o','-h '+host+' -p '+port,'-w','start')
    const setup=await connect('postgres')
    await setup.query("create database fixture template template0 encoding 'UTF8'")
    const admin=await connect(), a=await connect(), b=await connect(), c=await connect()
    console.log((await admin.query('select version()')).rows[0].version)
    await admin.query(file('isolated.sql'))
    const [A,B,C,D,E]=Array.from({length:5},()=>uuid())
    // Mark this disposable cluster like the PGlite fixture. No push worker
    // or external scheduler is installed in the local PostgreSQL distribution.
    await admin.query("select set_config('test.uid',$1,false)",[A])
    const legacy=uuid()
    for(const f of readdirSync(new URL('../migrations/',import.meta.url)).filter(x=>x.endsWith('.sql')).sort()){
        if(f.includes('private_journal')){
            for(const id of [A,B,C,D,E]){
                await admin.query('insert into auth.users values($1)',[id])
                await admin.query("insert into profiles(id,display_name) values($1,'fixture')",[id])
            }
            await admin.query("insert into couples(id,name,invite_code,friend_code) values($1,'old','OLD123','OLD456')",[legacy])
            await admin.query('insert into couple_members(couple_id,user_id) values($1,$2),($1,$3)',[legacy,D,E])
            await admin.query("with p as (insert into places(provider,name,category) values('manual','test','cafe') returning id) insert into couple_places(couple_id,place_id,is_public,created_by) select $1,id,true,$2 from p",[legacy,D])
        }
        await admin.query(file('../migrations/'+f))
    }
    assert.deepEqual((await admin.query('select is_public,kind,visit_date from couple_places')).rows,
        [{is_public:false,kind:'legacy',visit_date:null}])
    await as(a,A);await as(b,B);await as(c,C)
    // Prove contention before committing, without relying on a fixed sleep.
    async function race(first,second,x,y,expected) {
        await first.query('begin')
        await ok(first,...x)
        const pending=rpc(second,...y).catch(e=>({failed:e.message}))
        let blocked=false
        for(let i=0;i<100 && !blocked;i++){
            blocked=(await admin.query('select $1::int=any(pg_blocking_pids($2)) as held',
                [first.processID,second.processID])).rows[0].held
            if(!blocked) await pause(10)
        }
        await first.query('commit')
        const result=await pending
        assert.ok(blocked,x[0]+' did not block '+y[0])
        assert.equal(result.error??result.ok,expected??true,JSON.stringify(result))
        console.log(x[0]+' → '+y[0],expected??'ok')
    }
    await ok(a,'create',{name:'demo'})
    const first=await ok(a,'state')
    await race(a,b,['cancelInvite',{coupleId:first.coupleId}],['join',{code:first.code}],'not_found')
    await ok(a,'create',{name:'reverse'})
    const another=await ok(a,'state')
    await race(b,a,['join',{code:another.code}],['cancelInvite',{coupleId:another.coupleId}],'connected')
    await ok(a,'disconnect',{coupleId:another.coupleId})
    await admin.query('update couples set delete_after=clock_timestamp() where id=$1',[another.coupleId])
    await admin.query('select v2_cleanup()')
    await ok(a,'create',{name:'test'})
    const {code,coupleId}=await ok(a,'state')
    await race(b,c,['join',{code}],['join',{code}],'full')
    assert.equal((await ok(c,'state')).status,'none')
    assert.equal((await ok(a,'state')).status,'active')
    const {id}=await ok(a,'register',{name:'ab',address:'서울',category:'cafe',kind:'candidate'})
    const info=async user=>(await ok(user,'detail',{id})).place
    await race(a,b,['interest',{id,value:false,confirmed:true}],['interest',{id,value:true}])
    assert.equal((await info(a)).partner,true)
    assert.equal((await info(a)).mine,false)
    await race(a,b,['interest',{id,value:true}],['interest',{id,value:false,confirmed:true}])
    assert.equal((await info(a)).mine,true)
    assert.equal((await info(b)).mine,false)
    const visit={id,version:(await info(a)).version,date:'2024-01-01'}
    await race(a,b,['visit',visit],['visit',{...visit,date:'2024-01-02'}],'conflict')
    assert.equal((await info(b)).date,visit.date)
    const growth = async user => (await ok(user,'state')).growth
    const shared = await growth(a)
    assert.equal(shared.xp,22)
    assert.equal(shared.cherry,true)
    const equip = {coupleId,revision:shared.revision,item:'cherry',pose:'none'}
    await race(a,b,['equip',{...equip,reaction:'spin'}],['equip',{...equip,item:'none',reaction:'wiggle'}],'conflict')
    assert.equal((await growth(b)).item,'cherry')
    assert.equal((await growth(b)).reaction,'spin')
    const duplicate=await ok(b,'register',{name:'ab',address:'서울',category:'cafe',kind:'visited',date:visit.date})
    const repeated={id:duplicate.id,version:(await ok(b,'detail',{id:duplicate.id})).place.version}
    await race(a,b,['visit',{...repeated,date:'2024-01-08'}],['visit',{...repeated,date:'2024-01-09'}],'conflict')
    assert.equal((await growth(a)).xp,22,'repeated journal date edit')
    const edit={id,version:(await info(a)).version,date:null}
    await race(a,b,['updatePlace',edit],['updatePlace',{...edit,date:'2024-01-03'}],'conflict')
    assert.equal((await info(b)).date,null)
    const stage=async (db,user)=>{
        const requestId=uuid(),path='v2/'+user+'/'+requestId+'.webp'
        const data={id,requestId,path}
        await ok(db,'stagePhoto',data)
        await admin.query("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[path])
        return data
    }
    await ok(a,'addPhoto',await stage(a,A))
    await ok(b,'addPhoto',await stage(b,B))
    for(let i=1;i<9;i++) await ok(a,'addPhoto',await stage(a,A))
    const a2=await connect()
    await as(a2,A)
    await race(a,a2,['addPhoto',await stage(a,A)],['addPhoto',await stage(a2,A)],'photo_limit')
    assert.equal((await info(b)).photos.length,1)
    const tagIds=[(await ok(a,'detail',{id})).tags[0].id]
    const ratings=score=>['커피맛','디저트','분위기','좌석편의','만족도'].map(label=>({score,label}))
    const review={id,version:(await info(a)).version,metrics:ratings(4.5),tagIds,comment:'fixture'}
    await race(a,b,['review',review],['review',{...review,metrics:ratings(5)}])
    assert.equal((await growth(a)).xp,26)
    assert.equal((await growth(b)).weekly.reviewed,true)
    const before=await growth(a)
    const meal={coupleId,revision:before.revision,date:before.care.date,kind:'cookie'}
    await race(a,b,['snack',meal],['snack',meal],'conflict')
    assert.equal((await growth(b)).xp,26.5)
    assert.equal((await growth(a)).snack,false)
    assert.equal((await growth(b)).care.kind,'milk')
    const milk={...meal,kind:'milk',revision:(await growth(b)).revision}
    const draft={...equip,revision:before.revision,outfitVersion:before.outfitVersion,reaction:'wiggle'}
    await race(b,a,['snack',milk],['equip',draft])
    assert.equal((await growth(a)).milkDays,1)
    assert.equal((await growth(b)).reaction,'wiggle')
    const gift={...meal,kind:'gift',item:'crown'}
    await race(a,b,['snack',gift],['snack',gift],'conflict')
    const roundA={...meal,kind:'play',roundId:uuid()},roundB={...roundA,roundId:uuid()}
    await race(a,b,['snack',roundA],['snack',roundB])
    await admin.query('select pg_sleep(2.05)')
    await race(a,b,['snack',{...roundA,kind:'catch',combo:5}],['snack',{...roundB,kind:'catch',combo:5}],'conflict')
    assert.equal((await growth(a)).xp,27)
    assert.equal((await growth(b)).xp,27)
    assert.equal((await growth(b)).care.day.events.filter(e=>e.kind==='catch').length,1)
    console.log('PASS two-session visit, outfit, daily cookie, milk, gift, 5-combo and review under row contention')
    assert.equal((await info(a)).average,4.8)
    assert.equal((await info(b)).average,4.8)
    assert.equal((await info(b)).photos.length,11)
    await ok(a,'deleteReview',{id,version:(await info(a)).version})
    assert.equal((await info(a)).partnerReview,undefined)
    assert.equal((await info(b)).photos.length,1)
    await race(a,b,['disconnect',{coupleId}],['review',{...review,version:(await info(b)).version}],'locked')
    await ok(b,'restore',{coupleId})
    await ok(a,'disconnect',{coupleId})
    // Start restore before expiry. Hold the row past expiry and verify
    // wall-clock time, not transaction start, decides the outcome.
    await admin.query("update couples set delete_after=clock_timestamp()+interval '2 seconds' where id=$1",[coupleId])
    await admin.query('begin')
    await admin.query('select id from couples where id=$1 for update',[coupleId])
    const restoring=rpc(b,'restore',{coupleId}).catch(e=>({failed:e.message}))
    let observed=false
    for(let i=0;i<100 && !observed;i++){
        observed=(await admin.query('select $1::int=any(pg_blocking_pids($2)) and clock_timestamp()<delete_after as held from couples where id=$3',
            [admin.processID,b.processID,coupleId])).rows[0].held
        if(!observed) await pause(10)
    }
    assert.ok(observed)
    await admin.query('select pg_sleep(greatest(0,extract(epoch from delete_after-clock_timestamp()))) from couples where id=$1',[coupleId])
    await c.query('reset role;select v2_cleanup()')
    assert.equal((await c.query('select count(*)::int n from couples where id=$1',[coupleId])).rows[0].n,1)
    await admin.query('commit')
    assert.equal((await restoring).error,'expired')
    await admin.query("update duribun.files set due=now()")
    const {paths}=(await admin.query('select v2_cleanup() as result')).rows[0].result
    await admin.query('delete from storage.objects where name=any($1)',[paths])
    await admin.query('select v2_cleanup($1)',[paths])
    console.log('restore blocked past expiry → expired; cleanup skipped locked row then completed')
    assert.equal((await ok(a,'state')).status,'none')
    assert.equal((await admin.query('select id from couples')).rows[0].id,legacy)
    console.log('PASS F02 F05 F06 F08 F10 F11')
} finally {
    await Promise.allSettled(clients.map(db=>db.end()))
    if(readdirSync(cwd+cluster).includes('postmaster.pid')) run('pg_ctl','-D',cluster,'-m','fast','-w','stop')
    assert.ok(!readdirSync(cwd+cluster).includes('postmaster.pid'))
    console.log('Temporary PostgreSQL stopped')
}
