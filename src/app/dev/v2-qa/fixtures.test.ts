import { describe, expect, it } from 'vitest'

import { fixtures } from './fixtures'

describe('private mobile preview', () => {
    it('moves the candidate once and restores both interests on undo', async () => {
        const {run} = fixtures('wish')
        const query = {kind:'candidate',filter:'both',offset:0}
        const candidate = (await run('list',query)).items?.[0]
        const id = candidate?.id
        await run('visit',{id,date:'2026-12-21'})
        expect((await run('list',query)).items).toHaveLength(0)
        const home = await run('list',{kind:'visited',filter:'all',offset:0})
        expect(home.items?.[0]).toMatchObject({id,fromCandidate:true,canUndo:true})
        expect(new Set(home.items?.map(p=>p.id)).size).toBe(home.items?.length)
        await run('undo',{id})
        expect((await run('list',query)).items?.[0]).toMatchObject({id,mine:true,partner:true})
    })
    it('withholds partner photos and thumbnails until both reviews are complete', async () => {
        const {run} = fixtures('photo')
        const place = (await run('detail',{id:'0'})).place
        expect(place).toMatchObject({
            myRated:false,partnerRated:true,partnerReview:null,average:null,
            commonTags:[],photos:[],thumbnail:null,canUndo:false,
        })
        const complete = (await fixtures('compare').run('detail',{id:'0'})).place
        expect(complete?.photos?.some(photo=>!photo.mine)).toBe(true)
    })
    it('keeps the growth activity list in sync with the preview',async()=>{
        const fresh = await fixtures('xp0').run('state')
        expect(fresh.growth).toMatchObject({weekly:{visits:0,registered:false},recent:[]})
        const {run} = fixtures('xp160')
        await run('snack',{coupleId:'qa',revision:1})
        const after = await run('state')
        expect(after.growth?.weekly.snacked).toBe(true)
        expect(after.growth?.recent.map(entry=>entry.kind)).toEqual(['snack','visit','register'])
    })
})
