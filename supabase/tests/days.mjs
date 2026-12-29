// Runs only on a disposable, isolated PGlite database.
import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const db = new PGlite({extensions:{pgcrypto}})
const sql = async (q,args=[]) => (await db.query(q,args)).rows[0]
const as = user => db.exec("reset role; set role authenticated; set test.uid='"+user+"'")
const run = async (action, data={}) => {
    const {value}=await sql('select public.v2($1,$2) as value',[action,JSON.stringify({requestId:uuid(),...data})])
    assert.equal(value.ok,true,action+' '+JSON.stringify(value))
    return value
}
const [a,b,other]=[uuid(),uuid(),uuid()]
try {
    await db.exec(readFileSync(new URL('./isolated.sql',import.meta.url),'utf8'))
    await db.exec("set test.uid='"+a+"'")
    const base=new URL('../migrations/',import.meta.url)
    for (const file of readdirSync(base).filter(file=>file.endsWith('.sql')&&file<='20270208000000_days.sql').sort())
        await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    for (const id of [a,b,other]) {
        await sql('insert into auth.users values ($1)',[id])
        await sql("insert into profiles(id,display_name) values ($1,'fixture')",[id])
    }
    await as(a)
    await run('create',{name:'test'})
    const {coupleId,code}=await run('state')
    const days=async (p={op:'read'})=>(await sql('select public.journal_days($1,$2) as value',[coupleId,JSON.stringify(p)])).value
    assert.equal((await days()).error,'forbidden')
    await as(b)
    await run('join',{code})
    const date='2024-02-29'
    const add = async (title,day) => (await run('register',{kind:'visited',userRegionCode:'서울',userPlaceName:title,
        category:'cafe',date:day,address:'서울'})).id
    const first=await add('공원',date), next=await add('가게',date), misplaced=await add('다른 날','2024-03-01')
    const requestId=uuid(), path='v2/'+b+'/'+requestId+'.webp'
    await run('stagePhoto',{id:first,path,requestId})
    await db.exec('reset role')
    await sql("insert into storage.objects(bucket_id,name) values('review-photos',$1)",[path])
    await as(b)
    const cover=(await run('addPhoto',{id:first,path,requestId})).photoId
    const visit = async (id,time) => ({id,time,version:(await run('detail',{id})).place.version})
    const visits=[await visit(first,'15:30'),await visit(next,null)]
    const data={op:'save',revision:0,date,line:'소중한 시간',title:'그날',cover,order:[next,first],visits}
    assert.deepEqual(await days(),{ok:true,notes:{}})
    assert.equal((await days({...data,order:[next,next]})).error,'invalid')
    assert.equal((await days({...data,order:[next,misplaced]})).error,'invalid')
    assert.equal((await days({...data,visits:[visits[0]]})).error,'stale')
    assert.equal((await days({...data,line:'x'.repeat(151)})).error,'invalid')
    assert.equal((await days({...data,visits:[{...visits[0],time:'25:33'},visits[1]]})).error,'invalid')
    assert.equal((await days({...data,cover:uuid()})).error,'invalid')
    assert.equal((await run('detail',{id:first})).place.visitTime,null)
    const saved=await days(data)
    assert.deepEqual(saved.notes[date],{date,title:data.title,line:data.line,cover,order:[next,first],revision:1})
    assert.equal((await run('detail',{id:first})).place.visitTime,'15:30')
    assert.equal((await days(data)).error,'stale')
    await as(other)
    assert.equal((await days()).error,'forbidden')
    assert.equal((await days(data)).error,'forbidden')
    await assert.rejects(sql('select * from duribun.day_notes'),{code:'42501'})
    await as(a)
    const before=(await days()).notes[date]
    assert.equal(before.title,'그날')
    const edit={...data,revision:1,visits:[await visit(first,null),visits[1]],order:[],title:'우리'}
    if (!before.cover) assert.equal((await days(edit)).error,'invalid')
    delete edit.cover
    assert.equal((await days(edit)).notes[date].title,'우리')
    await as(b)
    assert.equal((await days()).notes[date].cover,cover)
    await run('disconnect',{coupleId})
    assert.equal((await days()).error,'forbidden')
    console.log('PASS day notes, ownership, time, order, cover, partner access, disconnection and stale writes')
} finally { await db.close() }
