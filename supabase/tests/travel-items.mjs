import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export async function verifyTravelItems(migration,{db,sql,A,B,E,as,ok,fails}) {
    const definition=()=>sql(`select pg_get_functiondef(oid) body,proacl::text acl,prosecdef elevated
        from pg_proc where oid='duribun.change_growth(uuid,text,jsonb,timestamptz)'::regprocedure`)
    const growth=async()=>(await ok('state')).growth
    const before=await definition()
    await db.exec('begin')
    await as(A)
    await ok('create')
    const {coupleId,code}=await ok('state')
    await as(B)
    await ok('join',{code})
    const original=await growth()
    const draft=({revision,outfitVersion},item)=>({
        coupleId,revision,outfitVersion,item,pose:'none',reaction:'spin',requestId:randomUUID(),
    })
    assert.equal(original.xp,0)
    await fails('equip',draft(original,'backpack'),'invalid')
    await db.exec('reset role; savepoint travel')
    await db.exec(migration)
    const after=await definition()
    assert.equal(after.acl,before.acl)
    assert.equal(after.elevated,false)
    await as(A)
    assert.deepEqual(await growth(),original)
    const travelItems=['backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses']
    for (const [index,item] of travelItems.entries()) {
        const state=await growth()
        await fails('snack',{coupleId,revision:state.revision,date:state.care.date,kind:'gift',item},'invalid')
        await fails('equip',{...draft(state,item),pose:'wave'},'invalid')
        const wear=draft(state,item)
        const receipt=await ok('equip',wear)
        assert.deepEqual(await ok('equip',wear),receipt)
        assert.equal((await growth()).roomItem,item)
        await as(index%2===0?B:A)
        const peer=await growth()
        assert.equal(peer.roomItem,item)
        assert.equal(peer.item,'none')
        assert.equal(peer.reaction,'spin')
        assert.equal(peer.outfitVersion,state.outfitVersion+1)
        assert.equal(peer.revision,state.revision+1)
        assert.equal(peer.xp,0)
        assert.deepEqual(peer.gifts,[])
        await fails('equip',draft(state,'none'),'conflict')
        await fails('equip',draft(peer,'pudding'),'invalid')
    }
    const remove=draft(await growth(),'none')
    await as(E)
    await fails('equip',remove,'forbidden')
    await as(A)
    await ok('equip',{...remove,requestId:randomUUID()})
    assert.equal((await growth()).roomItem,undefined)
    await db.exec('reset role')
    await assert.rejects(db.exec(migration),/Unexpected room item contract/)
    await db.exec('rollback to travel')
    assert.deepEqual(await definition(),before)
    await as(B)
    assert.deepEqual(await growth(),original)
    await db.exec('rollback')
    console.log('PASS seven shared travel accessories, zero XP, gift exclusion, conflict, isolation and rollback')
}
