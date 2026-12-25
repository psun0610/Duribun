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
})
