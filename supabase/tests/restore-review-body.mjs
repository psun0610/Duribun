import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync, readdirSync } from 'node:fs'
import { randomUUID as uuid } from 'node:crypto'
import assert from 'node:assert/strict'

const db = new PGlite({extensions:{pgcrypto}})
const run=async (query,args=[]) => (await db.query(query,args)).rows
const apply=()=>run(readFileSync(new URL('../ops/restore-review-body.sql',import.meta.url),'utf8'))
const a=uuid(), couple=uuid(), tag=uuid()
const examples=[
    ['지금\n\n[예전 후기 · 3.8 → 4.5점]  첫 줄\n둘째 줄 🍓', '첫 줄\n둘째 줄 🍓'],
    ['지금\r\n\r\n[예전 후기 · 4.8점]\r\n좋았어', '좋았어'],
    ['[예전 후기 4점]  처음!', '처음!'],
    ['평범한 글'],
    ['문장 안의 [예전 후기 4점] 인용'],
    ['보호\n[예전 후기 4점] \n'],
    ['보호\n[예전 후기 4점] 첫째\n[예전 후기 5점] 둘째'],
    ['보호\n[예전 후기 9점] 잘못된 점수'],
    ['보호\n[예전 후기 참고] 일반 메모']
]
try {
    await db.exec(readFileSync(new URL('./isolated.sql',import.meta.url),'utf8'))
    await db.exec("set test.uid='"+a+"'")
    const base=new URL('../migrations/',import.meta.url)
    for(const file of readdirSync(base).filter(f=>f.endsWith('.sql')).sort()){
        await db.exec(readFileSync(new URL(file,base),'utf8').replaceAll('\r\n','\n'))
    }
    await run('insert into auth.users values ($1)',[a])
    await run("insert into profiles(id,display_name) values ($1,'fixture')",[a])
    await run("insert into couples(id,name,invite_code,friend_code) values($1,'fixture','ABCDEF','ABCDEF')",[couple])
    await run('insert into couple_members(couple_id,user_id) values($1,$2)',[couple,a])
    await run("insert into tags(id,label) values($1,'fixture')",[tag])
    const changes=new Map()
    for(const [i,[comment,replacement]] of examples.entries()){
        const id=uuid(), place=uuid()
        await run("insert into places(id,provider,provider_place_id,name,created_by) values($1,'kakao',$2,$2,$3)",[place,String(110+i),a])
        await run("insert into couple_places(id,place_id,couple_id,kind,created_by,live_query,user_place_name,user_region_code,journal_address,journal_category) values($1,$2,$3,'visited',$4,'서울 합정','합정','서울','미상','cafe')",[id,place,couple,a])
        await run("insert into reviews(id,couple_place_id,author_id,one_line_review,rating,recommendation,share_comment) values($1,$2,$3,$4,4.5,'yes',false)",[id,id,a,comment])
        await run('insert into review_tags values($1,$2)',[id,tag])
        await run("insert into review_ratings(review_id,rating_key,rating_label,score) values($1,'value','가성비',4)",[id])
        if(replacement) changes.set(id,replacement)
    }
    const snapshot=()=>run('select * from reviews join review_tags t on t.review_id=reviews.id join review_ratings m on m.review_id=reviews.id order by reviews.id')
    const initial=await snapshot()
    assert.equal(initial.length,examples.length)
    const counts=[{candidates:8,replaced:3,skipped:5}]
    await db.exec('begin')
    assert.deepEqual(await apply(),counts)
    await db.exec('rollback')
    assert.deepEqual(await snapshot(),initial)
    await db.exec('set role authenticated')
    await assert.rejects(apply(),{code:'42501'})
    await db.exec('reset role')
    assert.deepEqual(await apply(),counts)
    const after=await snapshot()
    assert.deepEqual(after,initial.map((row,i)=>changes.has(row.id)
        ? {...row,one_line_review:changes.get(row.id),updated_at:after[i].updated_at} : row))
    assert.deepEqual(await apply(),[{candidates:5,replaced:0,skipped:5}])
    assert.deepEqual(await snapshot(),after)
    console.log('PASS 3 restored, 6 unchanged, rollback, role, rating/tag retention and repeat')
} finally {
    await db.close()
}
