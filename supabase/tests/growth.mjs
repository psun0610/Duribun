// Only called from v2.mjs on its disposable PGlite database. Exercise the public
// RPC and real grants. Every scenario starts before or immediately after cutover.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

export async function verifyGrowth(migration,{db,sql,A,B,E,as,ok,fails,ratings,addPhoto}) {
    const growth = async () => (await ok('state')).growth
    const register = (name,date,extra={}) =>
        ok('register',{kind:'visited',name,address:'서울',category:'cafe',date,...extra})
    const version = async id => (await ok('detail',{id})).place.version
    const review = async (id,user,photo=true) => {
        await as(user)
        if (photo) await addPhoto(user,id)
        const {place,tags}=await ok('detail',{id})
        const input={id,requestId:uuid(),version:place.version,metrics:ratings(5),comment:'좋아요',tagIds:[tags[0].id]}
        await ok('review',input)
        await ok('review',input)
    }
    const pair = async () => {
        await as(A)
        await ok('create',{name:'fixture'})
        const waiting=await ok('state')
        assert.equal(waiting.growth,undefined)
        await as(B)
        await ok('join',{code:waiting.code})
        await as(A)
        return waiting.coupleId
    }
    const helpers=async ()=>(await db.query(`select oid::regprocedure::text signature
        from pg_proc where pronamespace='duribun'::regnamespace
          and (has_function_privilege('authenticated',oid,'execute')
            or has_function_privilege('anon',oid,'execute'))
        order by 1`)).rows
    const previousGrants=await helpers()

    // Apply the original SQL on top of a real pre-migration couple. Roll it
    // back at each old milestone to prove migration does not reset a stage.
    await db.exec('begin')
    const legacyId=await pair()
    await ok('proposePet',{coupleId:legacyId,revision:0,species:'cat',name:'나비'})
    await as(B)
    await ok('acceptPet',{coupleId:legacyId,revision:1})
    await as(A)
    const existingPair=(await ok('state')).pair
    await register('후보',null,{kind:'candidate'})
    for(let n=1; n<=20; n++){
        await register('기존 '+n,'2024-01-01')
        const floor={1:22,3:60,10:180,20:360}[n]
        if(!floor) continue
        await db.exec('reset role; savepoint cutover')
        const signals=async ()=>(await sql('select count(*) n from realtime.messages')).n
        const before=await signals()
        await db.exec(migration)
        assert.equal(await signals(),before,'no migration celebration signal')
        assert.deepEqual(await helpers(),previousGrants,'no new public functions in private schema')
        for(const table of ['growth_log','growth_book']){
            const {exposed}=await sql(`select has_table_privilege('authenticated',$1,'select,insert,update,delete')
                or has_table_privilege('anon',$1,'select,insert,update,delete') exposed`,['duribun.'+table])
            assert.equal(exposed,false)
        }
        await as(A)
        assert.deepEqual((await ok('state')).pair,existingPair)
        const legacy=await growth()
        assert.ok(legacy.xp>=floor,'legacy stage '+n)
        assert.equal(legacy.cherry,true)
        assert.equal((await ok('list',{kind:'visited'})).total,n)
        assert.equal((await ok('list',{kind:'candidate'})).total,1)
        await as(B)
        assert.equal((await growth()).xp,legacy.xp)
        await db.exec('rollback to cutover; release cutover')
        await as(A)
        assert.equal(await growth(),undefined)
    }
    await db.exec('rollback')

    // Time travel exists only in this rollback-only test. The runner installs
    // the unmodified migration again before running the existing v2 suite.
    await db.exec('begin')
    const date = day => new Date(Date.UTC(2024,0,1+day)).toISOString().slice(0,10) // Monday in Seoul
    const tick = (day,time='12:00:00') =>
        sql("select set_config('test.instant',$1,true)",[date(day)+'T'+time+'+09:00'])
    await tick(0)
    await db.exec(migration.replaceAll('clock_timestamp()', "current_setting('test.instant')::timestamptz"))
    const coupleId=await pair()
    const start=await growth()
    assert.equal(start.xp,0)
    assert.equal(start.cherry,false)
    assert.equal(start.snack,false)
    assert.equal(start.item,'none')
    assert.equal(start.pose,'none')
    await db.exec('savepoint empty')
    const reset = () => db.exec('rollback to empty')
    const equip = async (item,pose='none',revision) =>
        ok('equip',{coupleId,item,pose,revision:revision??(await growth()).revision})
    const action={coupleId,revision:start.revision,item:'cherry',pose:'none'}
    await fails('equip',action,'invalid')
    await fails('equip',{...action,item:'tiara',xp:360},'invalid')
    await fails('equip',{...action,item:'none',revision:undefined},'invalid')
    await fails('snack',action,'conflict')
    await as(E)
    await fails('equip',action,'forbidden')
    await fails('snack',action,'forbidden')
    await reset()

    // A candidate alone earns the register award. Repeated visits to the
    // same place on different days are distinct even after an undo.
    const candidate=await register('후보',null,{kind:'candidate'})
    assert.equal((await growth()).xp,2)
    assert.equal((await growth()).cherry,false)
    await ok('visit',{id:candidate.id,date:date(0),version:await version(candidate.id)})
    await ok('undo',{id:candidate.id,version:await version(candidate.id)})
    await tick(1)
    await ok('visit',{id:candidate.id,date:date(1),version:await version(candidate.id)})
    assert.equal((await growth()).xp,22,'same journal row cannot earn twice')
    const firstVisit=await register('직접 방문',date(0))
    await ok('undo',{id:firstVisit.id,version:await version(firstVisit.id)})
    await register('직접 방문',date(1))
    assert.equal((await growth()).xp,26,'different date and new visit row')
    await tick(7)
    await register('직접 방문',date(1))
    assert.equal((await growth()).xp,26,'past duplicate does not earn another registration')
    await reset()

    // Same day, two places; same place/date while its original row is gone.
    const requestId=uuid()
    const first=await register('첫집',date(0),{requestId})
    await register('첫집',date(0),{requestId})
    const initial=await growth()
    assert.equal(initial.xp,22)
    assert.equal(initial.cherry,true)
    assert.equal(initial.weekly.registered,true)
    await ok('undo',{id:first.id,version:await version(first.id)})
    await as(B)
    const duplicate=await register('첫집',date(0))
    assert.equal((await growth()).xp,22)
    await ok('visit',{id:duplicate.id,date:'2023-12-31',version:await version(duplicate.id)})
    assert.equal((await growth()).xp,22,'editing a duplicate must not earn a past week award')
    const two=await register('둘째',date(0))
    await ok('updatePlace',{id:two.id,date:null,version:await version(two.id)})
    await ok('updatePlace',{id:two.id,date:date(0),version:await version(two.id)})
    assert.equal((await growth()).xp,24)
    await register('셋째',date(0))
    await register('넷째',date(0))
    assert.equal((await growth()).xp,26)
    assert.equal((await ok('list',{kind:'visited'})).total,4)
    await as(A)
    await equip('cherry')
    await as(B)
    assert.equal((await growth()).item,'cherry')
    await fails('equip',{...action,item:'none',revision:initial.revision},'conflict')
    await fails('equip',{...action,item:'tiara',revision:(await growth()).revision},'invalid')
    await ok('disconnect',{coupleId})
    assert.equal(await growth(),undefined)
    await fails('equip',action,'locked')
    await fails('snack',action,'locked')
    await as(A)
    await ok('restore',{coupleId})
    assert.equal((await growth()).item,'cherry')
    await reset()

    // KST Sunday 23:59 and Monday 00:00 are in different weeks even in a
    // UTC server session. Old request receipts never grant a second snack.
    await tick(6,'23:59:59')
    await register('일요일',date(6))
    const sunday=await growth()
    assert.equal(sunday.snack,true)
    const eat={coupleId,revision:sunday.revision,requestId:uuid()}
    await ok('snack',eat)
    await ok('snack',eat)
    await as(B)
    await fails('snack',{...eat,requestId:uuid()},'conflict')
    const full=await growth()
    assert.equal(full.xp,24)
    assert.equal(full.snack,false)
    assert.equal(full.weekly.snacked,true)
    assert.deepEqual(full.recent[0],{kind:'snack',week:date(0),xp:2})
    await fails('snack',{coupleId,revision:full.revision},'conflict')
    await tick(7,'00:00:00')
    const monday=await growth()
    assert.deepEqual(monday.weekly,{visits:0,registered:false,reviewed:false,snacked:false})
    await register('월요일',date(7))
    assert.equal((await growth()).xp,47)
    await tick(13,'23:59:59')
    await as(A)
    await ok('snack',eat)
    assert.equal((await growth()).xp,47)
    await ok('snack',{coupleId,revision:(await growth()).revision})
    assert.equal((await growth()).xp,49)
    await db.exec('reset role')
    const notices=await db.query('select payload from realtime.messages where topic=$1 order by ctid',['journal:'+coupleId])
    assert.equal(notices.rows.filter(row=>row.payload.kind==='state').length,4,'join, invite and two snack signals')
    assert.equal(notices.rows.some(row=>'xp' in row.payload),false)
    await reset()

    // Backfills count for their own week. Neither unknown dates nor historical
    // records invent a recent streak or a return after absence.
    await tick(28)
    await register('옛날',date(0))
    assert.equal((await growth()).weekly.visits,0)
    assert.equal((await growth()).xp,22)
    await register('미상',null)
    assert.equal((await growth()).xp,42)
    await tick(35)
    await register('지금',date(35))
    assert.equal((await growth()).xp,64)
    await tick(84)
    await register('복귀',date(84))
    assert.equal((await growth()).xp,122)
    await register('같은 주',date(84))
    assert.equal((await growth()).xp,124)
    await reset()

    // The second review earns XP when completed. Edits, re-posting and
    // another pair of reviews in the same week must never award it twice.
    const one=await register('약속',date(0))
    const other=await register('카페',date(0))
    await review(one.id,A)
    assert.equal((await growth()).xp,24)
    await tick(7)
    await review(one.id,B)
    assert.equal((await growth()).xp,28)
    assert.equal((await growth()).weekly.reviewed,true)
    await review(other.id,A)
    await review(other.id,B)
    assert.equal((await growth()).xp,28)
    await tick(14)
    await review(one.id,B,false)
    await ok('deleteReview',{id:one.id,version:await version(one.id)})
    await review(one.id,B,false)
    assert.equal((await growth()).xp,28)
    assert.equal((await growth()).weekly.reviewed,false)
    await reset()

    // Real registration and review actions, not a parallel XP implementation.
    // Independent expected totals at crossing week and beyond 360 XP.
    for(const [interval,both,week,total] of [[1,true,13,361],[1,false,16,381],[2,false,21,362],[4,false,25,370]]){
        for(let current=1;current<=week+interval;current+=interval){
            const day=(current-1)*7
            await tick(day)
            const {id}=await register('데이트 '+current,date(day))
            if(both){
                await review(id,A)
                await review(id,B)
            }
            const {xp,item,revision}=await growth()
            if(current<week) assert.ok(xp<360,'early completion at week '+current)
            if(current===week) assert.equal(xp,total,'completion at week '+current)
            if(current>week) assert.ok(xp>total)
            if(current===1) await equip('cherry')
            else assert.equal(item,'cherry')
            if(interval===1 && !both && current>1){
                const rewards=[[120,'none','wave'],[180,'clover','none'],[240,'sticker','none'],
                    [300,'none','special'],[360,'tiara','none']]
                for(const [limit,item,pose] of rewards){
                    if(xp<limit) await fails('equip',{coupleId,item,pose,revision},'invalid')
                    else if(xp-24<limit){
                        await equip(item,pose)
                        await equip('cherry')
                        break
                    }
                }
            }
        }
        for(const [item,pose] of [['clover','wave'],['sticker','special'],['tiara','none'],['none','none']]){
            await equip(item,pose)
            await as(A)
            const equipped=await growth()
            assert.equal(equipped.item,item)
            assert.equal(equipped.pose,pose)
        }
        await reset()
    }
    await db.exec('rollback')
    console.log('PASS growth migration, isolation, weekly limits, late reviews, replay, awards and 13/16/21/25 weeks')
}

export async function verifyReactions(migration,{db,sql,A,B,E,as,ok,fails}) {
    const growth=async ()=>(await ok('state')).growth
    await db.exec('begin')
    await as(A)
    await ok('create',{name:'fixture'})
    const {coupleId,code}=await ok('state')
    await as(B)
    await ok('join',{code})
    await ok('register',{kind:'visited',name:'카페',address:'서울',category:'cafe',date:'2024-01-01'})
    const outfit={coupleId,item:'cherry',pose:'none'}
    await ok('equip',{...outfit,revision:(await growth()).revision})
    const old=await growth()
    await db.exec('reset role; savepoint before_reaction')
    await db.exec(migration)
    for(const role of ['anon','authenticated']){
        const {exposed}=await sql(`select has_table_privilege($1,'duribun.growth_book','select,insert,update,delete')
          or has_function_privilege($1,'duribun.change_growth(uuid,text,jsonb,timestamptz)','execute')
          or has_function_privilege($1,'duribun.growth_state(uuid,timestamptz)','execute') exposed`,[role])
        assert.equal(exposed,false)
    }
    await as(A)
    assert.deepEqual(await growth(),{...old,reaction:'heart'})
    const base={...outfit,revision:old.revision}
    for(const reaction of [null,'','nuzzle',false,['spin'],42]) {
        await fails('equip',{...base,reaction},'invalid')
    }
    const input={...base,reaction:'wiggle',requestId:uuid()}
    await ok('equip',input)
    await ok('equip',input)
    await as(B)
    await fails('equip',{...base,reaction:'spin'},'conflict')
    assert.deepEqual(await growth(),{...old,reaction:'wiggle',revision:old.revision+1})
    await ok('equip',{...outfit,revision:old.revision+1})
    assert.equal((await growth()).reaction,'wiggle','legacy client must not reset the reaction')
    await ok('equip',{...outfit,revision:old.revision+2,reaction:'spin'})
    await as(A)
    assert.deepEqual(await growth(),{...old,reaction:'spin',revision:old.revision+3})
    await as(E)
    await fails('equip',{...outfit,revision:old.revision+3,reaction:'heart'},'forbidden')
    await db.exec('rollback to before_reaction')
    await as(A)
    assert.deepEqual(await growth(),old)
    await db.exec('rollback')
    console.log('PASS pet reactions, migration rollback, permissions, revision, replay, legacy equip and unchanged growth')
}
