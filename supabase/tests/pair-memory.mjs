import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

export async function verifyPairMemory({db,sql,A,B,E,as,ok,ratings}) {
    await db.exec('begin; reset role')
    const owner=randomUUID()
    await sql('insert into auth.users values ($1)',[owner])
    await as(owner)
    const start=birth=>sql("select public.complete_pair_profile('profile','member@example.org',null,$1)",[birth])
    await start('2004-02-29')
    await start('2010-01-01')
    await db.exec('reset role')
    assert.equal((await sql("select born::text from duribun.birthdays where actor=$1",[owner])).born,'2004-02-29')
    await sql("insert into duribun.birthdays values ($1,false,'2004-02-29'),($2,true,'2000-01-01')",[A,B])
    await as(A)
    await ok('create',{name:'test'})
    const {coupleId,code}=await ok('state')
    await as(B)
    await ok('join',{code})
    assert.deepEqual((await ok('state')).pair.birthDays,{self:null,partner:'02-29'})
    await db.exec('reset role')
    const channel='pair-room:'+coupleId
    const allowed=async user=>{
        await sql("select set_config('test.uid',$1,true)",[user])
        return (await sql('select duribun.room_member($1) allowed',[channel])).allowed
    }
    assert.ok(await allowed(A))
    assert.ok(await allowed(B))
    assert.ok(!await allowed(E))
    const memory=async(op='peek',target=null,key=null)=>(await sql('select public.pair_memory($1,$2,$3,$4) result',[coupleId,op,target,key])).result
    await as(E)
    assert.equal(await memory(),null)
    let last
    for (let i=0;i<5;i++) {
        await as(A)
        const {id}=await ok('register',{kind:'visited',category:'restaurant',date:'2024-04-0'+(i+1),name:'fixture'+i,address:'서울'})
        for (const user of [A,B]){
            await as(user)
            const {place,tags}=await ok('detail',{id})
            const metrics=ratings(4,['맛','분위기','가성비','만족도'])
            if(user===B && i!==4) metrics[0].score=5
            await ok('review',{id,version:place.version,metrics,comment:'text',
                tagIds:[tags.find(t=>!t.category||t.category==='restaurant').id]})
            if(user===A) assert.equal(await memory('fold',id),null)
        }
        last=id
    }
    await as(A)
    assert.deepEqual(await memory('fold',last),{folded:true})
    assert.deepEqual((await memory()).folds,[last])
    const {story}=await memory('offer')
    assert.equal(story.type,'taste')
    assert.equal(story.count,4)
    assert.equal((await memory('open',null,story.key)).story.key,story.key)
    assert.ok(!(await memory('offer')).story)
    await as(B)
    assert.deepEqual((await memory()).folds,[])
    const {place}=await ok('detail',{id:last})
    await ok('deleteReview',{id:last,version:place.version})
    await as(A)
    assert.deepEqual((await memory()).folds,[])
    assert.ok(!(await memory('open',null,story.key)).story)
    await ok('disconnect',{coupleId})
    assert.equal(await memory(),null)
    await db.exec('reset role')
    assert.ok(!await allowed(A))
    await db.exec('rollback')
    console.log('PASS profile no overwrite, birthday masking, room auth, private folds, 4/5 tastes and withdrawal')
}
