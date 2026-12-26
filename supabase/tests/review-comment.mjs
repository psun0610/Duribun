import assert from 'node:assert/strict'
import { randomUUID as uuid } from 'node:crypto'

// Test the actual authenticated RPC on either side of the migration.
export async function verifyReviewComment(migration,{db,sql,E,F,as,ok,fails,ratings}) {
    await db.exec('begin')
    await as(E)
    const {id}=await ok('register',{kind:'visited',name:'후기 길이',address:'서울',category:'cafe'})
    const detail=async ()=>(await ok('detail',{id})).place
    const {place,tags}=await ok('detail',{id})
    const input={id,version:place.version,metrics:ratings(4),tagIds:[tags[0].id]}
    await fails('review',{...input,comment:'가'.repeat(41)},'invalid')
    await fails('review',{...input,comment:'첫 줄\n다음 줄'},'invalid')
    await ok('review',{...input,comment:'이전 후기'})
    const before=await detail()
    await db.exec('reset role')
    await db.exec(migration)
    assert.equal((await sql(`select count(*)::int n from pg_proc
        where oid='duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure
          and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute')
            or has_function_privilege('service_role',oid,'execute'))`)).n,0)
    await as(E)
    assert.deepEqual(await detail(),before)
    const comment='가'.repeat(297)+'\n🍓끝'
    const edit={...input,version:before.version}
    for (const invalid of ['  \n ', '줄\t중간', '줄\u0007중간',comment+'자',null,7]) {
        await fails('review',{...edit,comment:invalid},'invalid')
    }
    assert.deepEqual(await detail(),before)
    const request={...edit,comment:comment.replace('\n','\r\n'),requestId:uuid()}
    await ok('review',request)
    await ok('review',request)
    assert.equal((await detail()).myReview.comment,comment)
    await as(F)
    const hidden=await detail()
    assert.equal(hidden.partnerReview,undefined)
    assert.ok(!JSON.stringify(hidden).includes(comment.slice(0,100)))
    await ok('review',{...input,version:hidden.version,comment:'두 번째\n\n후기'})
    const shared=await detail()
    assert.equal(shared.myReview.comment,'두 번째\n\n후기')
    assert.equal(shared.partnerReview.comment,comment)
    await db.exec('reset role')
    await assert.rejects(db.exec(migration),/Unexpected review comment validation/)
    await db.exec('rollback')
    assert.ok((await sql("select pg_get_functiondef('duribun.change_place_core(text,jsonb,uuid,uuid)'::regprocedure) as code")).code.includes('length(body) not between 1 and 40'))
    console.log('PASS review 300 code points, newlines, invalid input, privacy, replay, grants and rollback')
}
