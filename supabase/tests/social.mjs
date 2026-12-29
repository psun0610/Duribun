// Local only. Never open a hosted database or contact a place service.
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync, readdirSync } from 'node:fs'
import { randomUUID as uuid } from 'node:crypto'
import assert from 'node:assert/strict'

const db = new PGlite({extensions:{pgcrypto}})
const sql=async (query,args=[]) => (await db.query(query,args)).rows[0]
const [a,b,c,d,e,f,g,x,y,z] = Array.from({length:10},uuid)
const rpc=async (u,s,act,input={}) => (await sql('select public.v2_social($1,$2,$3,$4::jsonb) body',[u,s,act,JSON.stringify(input)])).body
const save=async (u,scope,fields=63) => rpc(u,x,'configure',{scope,fields})
const feed=async (u=c,s=y) => (await rpc(u,s,'feed',{})).cards
const book=async (num) => {
    const id=uuid(), place=uuid(), photo=uuid(), privateId=uuid()
    await sql("insert into places(id,provider,provider_place_id,name,created_by) values($1,'kakao',$2,$2,$3)",[place,num,a])
    await sql("insert into couple_places(id,place_id,couple_id,kind,created_by,live_query,user_place_name,user_region_code,journal_address,journal_category,memo) values($1,$2,$3,'visited',$4,'서울 숨김','숨김','서울','미상','cafe','memo-hidden')",[id,place,x,a])
    await sql("insert into duribun.photos(id,place,actor,path,share_included) values($1,$2,$3,$4,true),($5,$2,$6,$7,false)",[photo,id,a,uuid(),privateId,b,uuid()])
    await sql("insert into reviews(couple_place_id,author_id,one_line_review,rating,recommendation,share_comment) values($1,$2,'secret',4,'yes',false)",[id,a])
    await sql("insert into reviews(couple_place_id,author_id,one_line_review,rating,recommendation,share_comment) values($1,$2,'allowed',5,'no',true)",[id,b])
    return {id,photo,privateId}
}
try {
    await db.exec(readFileSync(new URL('./isolated.sql',import.meta.url),'utf8'))
    await db.exec("set test.uid='"+a+"'")
    const base=new URL('../migrations/',import.meta.url)
    for(const file of readdirSync(base).filter(f=>f.endsWith('.sql')).sort()){
        await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    }
    for(const u of [a,b,c,d,e,f,g]){
        await sql('insert into auth.users values ($1)',[u])
        await sql("insert into profiles(id,display_name) values ($1,'private-name')",[u])
    }
    for(const [s,p,q] of [[x,a,b],[y,c,d],[z,e,f]]){
        await sql("insert into couples(id,name,invite_code,friend_code) values($1,'private-name',$2,$3)",[s,uuid().slice(0,6).toUpperCase(),uuid().slice(0,6).toUpperCase()])
        await sql('insert into couple_members(couple_id,user_id) values($1,$2),($1,$3)',[s,p,q])
    }
    for(const role of ['anon','authenticated']){
        await db.exec('set role '+role)
        await assert.rejects(rpc(a,x,'settings'),{code:'42501'})
        await assert.rejects(sql('select * from duribun.social_post'),{code:'42501'})
        await db.exec('reset role')
    }
    await db.exec('set role service_role')
    assert.equal((await rpc(g,x,'feed')).ok,false)
    assert.equal((await rpc(c,x,'feed')).ok,false)
    await db.exec('reset role')
    await book('112')
    await save(a,2)
    await book('113')
    await save(b,1)
    assert.deepEqual(await feed(),[])
    const {id,photo,privateId}=await book('114')
    const ownSettings=await rpc(a,x,'settings',{entry:id,inspect:true})
    assert.equal(ownSettings.manual,false)
    assert.equal(ownSettings.publishedScope,1)
    assert.equal(ownSettings.publishedFields,63)
    assert.equal(ownSettings.card.mine,true)
    assert.deepEqual(ownSettings.card.photos,[photo])
    assert.equal((await rpc(a,x,'settings',{entry:id})).card,null)
    assert.equal((await rpc(c,y,'settings',{entry:id,inspect:true})).ok,false)
    assert.doesNotMatch(JSON.stringify(ownSettings.card),/memo-hidden|private-name|secret/)
    assert.deepEqual(await feed(),[])
    const first=(await rpc(a,x,'invite')).code
    const code=(await rpc(b,x,'invite')).code
    assert.equal((await rpc(c,y,'preview',{code:first})).ok,false)
    assert.equal((await rpc(a,x,'preview',{code})).error,'own')
    const {handle}=await rpc(c,y,'preview',{code})
    assert.ok(handle)
    assert.deepEqual(await feed(),[])
    assert.equal((await rpc(c,y,'accept',{code,handle})).ok,true)
    assert.equal((await rpc(e,z,'accept',{code,handle})).ok,false)
    const [card]=await feed()
    assert.equal(card.scope,1)
    assert.deepEqual(card.photos,[photo])
    assert.equal(card.average,4.5)
    assert.equal(card.reviews.some(r=>r.comment==='allowed'),true)
    assert.doesNotMatch(JSON.stringify(card),/memo-hidden|private-name|secret/)
    assert.deepEqual(await feed(e,z),[])
    const post=card.id
    assert.equal((await rpc(c,y,'photo',{post,photo})).ok,true)
    assert.equal((await rpc(c,y,'photo',{post,photo:privateId})).ok,false)
    assert.equal((await rpc(e,z,'photo',{post,photo})).ok,false)
    const pick={provider:'114',label:'우리 이름',area:'서울',post}
    const {saved}=await rpc(c,y,'pick',pick)
    assert.ok(saved)
    assert.equal((await rpc(d,y,'pick',pick)).saved,saved)
    assert.equal((await rpc(c,y,'source',{entry:saved})).source,card.title)
    assert.equal((await sql('select user_place_name from couple_places where id=$1',[saved])).user_place_name,pick.label)
    await rpc(c,y,'follow',{handle})
    await rpc(d,y,'unfriend',{handle})
    assert.deepEqual(await feed(),[])
    assert.equal((await rpc(c,y,'source',{entry:saved})).source,null)
    assert.equal((await rpc(c,y,'friends')).people[0].kind,'follow')
    await save(b,2)
    assert.deepEqual(await feed(),[])
    await book('115')
    assert.equal((await feed()).length,1)
    await rpc(c,y,'block',{handle})
    assert.deepEqual(await feed(),[])
    assert.equal((await rpc(c,y,'friends')).people.length,1)
    await rpc(c,y,'unblock',{handle})
    await save(a,2,2)
    await save(a,2)
    assert.deepEqual((await feed())[0].photos,[])
    await save(a,0)
    await save(a,2)
    assert.deepEqual(await feed(),[])
    assert.equal((await rpc(a,x,'settings',{entry:id,inspect:true})).card,null)
    await sql('delete from reviews where author_id=$1 and couple_place_id=$2',[a,id])
    console.log('PASS isolated grants, couple scoping, consent, invitation, private photos, source, duplicate, revoke, block, no backfill')
} catch (e) {
    console.error(e.message,e.detail,e.where,e.position,e.query?.slice(Number(e.position)-70, Number(e.position)+70),e.stack?.split('\n').filter(s=>s.includes('social.mjs')))
    process.exitCode=1
} finally {await db.close()}
