import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
try {
await db.exec(`create schema auth; create schema duribun; create role authenticated; create role anon;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');`)
await db.exec(readFileSync('supabase/migrations/20270223000000_account_deletion_request.sql','utf8'))
await db.exec(readFileSync('supabase/migrations/20270225000000_deletion_status.sql','utf8'))
const status=async stamp=>(await db.query('select receipt::text, processing from public.deletion_status($1)',[stamp??null])).rows
const claim=async stamp=>(await db.query("select duribun.claim_deletion('00000000-0000-0000-0000-000000000001',$1) as ok",[stamp])).rows[0].ok
const request=async submit=>(await db.query('select public.account_deletion_request($1)::text as stamp',[submit])).rows[0].stamp
await db.exec('set role anon')
await assert.rejects(request(true))
await assert.rejects(status())
await db.exec('set role authenticated')
await assert.rejects(request(true))
await db.exec("set test.uid='00000000-0000-0000-0000-000000000001'")
assert.equal(await request(false),null)
const time=await request(true)
assert.ok(time)
assert.equal(await request(true),time)
await db.exec("set test.uid='00000000-0000-0000-0000-000000000002'")
assert.equal(await request(false),null)
await assert.rejects(db.query('select * from duribun.account_deletion_requests'))
assert.deepEqual(await status(time),[])
await assert.rejects(claim(time))
await db.exec("set test.uid='00000000-0000-0000-0000-000000000001'")
assert.deepEqual(await status(),[{receipt:time,processing:false}])
assert.deepEqual(await status(time),[])
await db.exec('reset role')
assert.equal(await claim(time),false)
await db.exec('set role authenticated')
const again=await request(true)
assert.deepEqual(await status(time),[{receipt:again,processing:false}])
await db.exec('reset role')
assert.equal(await claim(again),true)
assert.equal(await claim(again),false)
await db.exec('set role authenticated')
assert.deepEqual(await status(again),[{receipt:again,processing:true}])
await db.exec('reset role')
assert.equal((await db.query('select * from auth.users')).rows.length,2)
assert.equal((await db.query('select * from duribun.account_deletion_requests')).rows.length,1)
console.log('PASS account deletion intake, identity isolation, retry, no implicit purge')
}finally{await db.close()}
