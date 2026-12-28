import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

export async function verifyPairBooks(db) {
await db.exec('reset role; begin')
const sql = async (q,args=[]) => (await db.query(q,args)).rows[0]
const [a,b,c,d,space,other,diary,frame,letter,response] = Array.from({length:10},()=>randomUUID())
await sql("select set_config('test.uid',$1,true)",[a])
const call = async (actor,op,data={},room=space) =>
    (await sql('select public.pair_books($1,$2,$3,$4) as result',[actor,room,op,JSON.stringify(data)])).result
try {
    for(const user of [a,b,c,d]){
        await sql('insert into auth.users values($1)',[user])
        await sql("insert into profiles(id,display_name) values($1,'test')",[user])
    }
    for(const [room,left,right,code] of [[space,a,b,'ADB123'],[other,c,d,'CEF234']]){
        await sql("insert into couples(id,name,invite_code,friend_code) values($1,'test',$2,$3)",
            [room,code,code.split('').reverse().join('')])
        await sql('insert into couple_members(couple_id,user_id) values($1,$2),($1,$3)',[room,left,right])
    }
    for(const role of ['anon','authenticated']){
        await db.exec('set role '+role)
        await db.exec('savepoint denied')
        await assert.rejects(call(a,'snapshot'),/permission denied/)
        await db.exec('rollback to denied')
        await assert.rejects(sql('select * from duribun.pair_books'),/permission denied/)
        await db.exec('rollback to denied')
        await db.exec('reset role')
    }
    await db.exec('set role service_role')
    const entry={body:'첫날',sky:1,lines:[]}
    assert.equal((await call(a,'diary',{id:diary,entry})).ok,true)
    await call(a,'diary',{id:diary,entry})
    assert.equal((await call(a,'snapshot')).pages.length,1)
    assert.equal((await call(b,'snapshot')).pages[0].owner,1)
    assert.deepEqual((await call(b,'page',{id:diary})).entry,entry)
    assert.equal((await call(b,'diary',{id:diary,entry})).error,'stale')
    assert.equal((await call(c,'page',{id:diary})).error,'forbidden')
    assert.equal((await call(c,'page',{id:diary},other)).ok,false)
    const lines=[[[3,5,0]]]
    assert.equal((await call(a,'letter',{id:letter,entry:lines})).ok,true)
    assert.equal((await call(a,'open',{id:letter})).ok,false)
    assert.equal((await call(b,'letter',{id:response,base:letter,entry:lines})).error,'stale')
    assert.equal((await call(b,'open',{id:letter})).ok,true)
    assert.equal((await call(b,'letter',{id:response,base:letter,entry:lines})).ok,true)
    assert.equal((await call(a,'snapshot')).letter.from,1)
    const {path}=await call(a,'stage',{id:frame})
    const crop={scale:1,x:0,y:0,frame:1,ratio:1}
    assert.equal((await call(a,'print',{id:frame,entry:crop})).ok,false)
    await db.exec('reset role')
    await sql("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[path])
    assert.equal((await call(a,'print',{id:frame,entry:crop})).ok,true)
    assert.equal((await call(b,'photo',{id:frame})).path,path)
    assert.equal((await call(c,'photo',{id:frame},other)).ok,false)
    assert.equal((await call(c,'frame',{id:randomUUID(),photo:frame,entry:crop},other)).ok,false)
    assert.equal((await call(b,'frame',{id:randomUUID(),photo:frame,entry:crop})).error,'stale')
    const replaced=randomUUID()
    await call(b,'frame',{id:replaced,photo:frame,base:frame,entry:{...crop,frame:7}})
    assert.equal((await call(a,'snapshot')).album[0].frame,7)
    await call(a,'frame',{id:randomUUID(),photo:null,base:replaced,entry:{}})
    const takenDown=await call(b,'snapshot')
    assert.equal(takenDown.album.length,1)
    assert.equal(takenDown.photo,null)
    const pending=async()=>sql("update couples set status='disconnect_pending',disconnect_requested_at=now(),disconnect_requested_by=$1,delete_after=now()+interval '7 days' where id=$2",[a,space])
    await pending()
    assert.equal((await call(b,'photo',{id:frame})).error,'forbidden')
    assert.equal((await call(a,'snapshot')).error,'forbidden')
    assert.equal((await sql("select isfinite(due) as yes from duribun.files where path=$1",[path])).yes,true)
    await sql("update couples set status='active',disconnect_requested_at=null,disconnect_requested_by=null,delete_after=null where id=$1",[space])
    assert.equal((await call(a,'snapshot')).pages.length,1)
    assert.equal((await sql("select isfinite(due) as yes from duribun.files where path=$1",[path])).yes,false)
    console.log('PASS pair books, frame history, letters, active permissions, expiry and restore')
} finally { await db.exec('rollback') }
}
