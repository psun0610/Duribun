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
    for (const file of readdirSync(base).filter(file=>file.endsWith('.sql')&&file<='20270211000000_couple_invitation.sql').sort())
        await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    for (const id of [a,b,other]) {
        await sql('insert into auth.users values ($1)',[id])
        await sql("insert into profiles(id,display_name) values ($1,'fixture')",[id])
    }
    await as(a)
    await run('create',{name:'test'})
    const {coupleId,code}=await run('state')

    const preview=async key=>(await sql('select public.journal_invitation($1) as value',[key])).value
    const note=async(month,line=null,version=null)=>(await sql('select public.journal_month($1,$2,$3,$4) as value',[coupleId,month,line,version])).value
    assert.equal((await preview(code)).ok,false)
    assert.equal((await note('2026-03')).error,'forbidden')
    await as(b)
    assert.equal((await preview('**')).ok,false)
    assert.equal((await preview(code)).sender,'fixture')
    assert.equal((await run('state')).status,'none')
    await run('join',{code})
    assert.equal((await note('2026-03','우리의 봄',0)).revision,1)
    assert.equal((await note('2026-00')).error,'invalid')
    await as(a)
    assert.equal((await note('2026-03')).line,'우리의 봄')
    assert.equal((await note('2026-04')).line,'')
    assert.equal((await note('2026-03','동시',0)).error,'stale')
    assert.equal((await note('2026-03','x'.repeat(151),1)).error,'invalid')
    await as(other)
    assert.equal((await preview(code)).ok,false)
    assert.equal((await note('2026-03')).error,'forbidden')
    assert.equal((await note('2026-03','x',1)).error,'forbidden')
    await as(a)
    assert.equal((await note('2026-03','',1)).line,'')
    await run('disconnect',{coupleId})
    assert.equal((await note('2026-03')).error,'forbidden')
    console.log('PASS month lines + invitation: visibility, no auto-join, concurrent edits, revocation')
} finally {
    await db.close()
}
