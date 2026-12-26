import { describe, expect, it } from 'vitest'

import { fixtures } from './fixtures'

const cafeReview = {
    id:'0',rating:4.5,tagIds:['0'],comment:'조용해서 좋아요.',
    metrics:['커피맛','디저트','분위기','좌석편의','만족도'].map(label=>({label,score:4.5})),
    photoConsents:{},photoCategories:{},
}
const photoInput = () => {
    const data=new FormData()
    data.set('id','0')
    return data
}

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
    it('saves and edits without photos and removes the last photo without deleting either review',async()=>{
        const {run,upload} = fixtures('write')
        const detail = async ()=>(await run('detail',{id:'0'})).place
        await run('review',cafeReview)
        expect(await detail()).toMatchObject({photos:[],thumbnail:null,average:4.8,canUndo:false})
        const {photoId}=await upload(photoInput())
        expect(await detail()).toMatchObject({thumbnail:photoId})
        expect((await run('deletePhoto',{id:'0',photoId})).ok).toBe(true)
        expect(await detail()).toMatchObject({photos:[],thumbnail:null,myRated:true,partnerRated:true,average:4.8})
        await run('review',{...cafeReview,comment:'또 오고 싶어요.'})
        expect(await detail()).toMatchObject({myReview:{comment:'또 오고 싶어요.'},photos:[],thumbnail:null})
        const home=await run('list',{kind:'visited',filter:'all',offset:0})
        expect(home.items?.[0]).toMatchObject({thumbnail:null,photos:[]})
    })
    it('reveals the partner photo only while both reviews are complete, even if mine has no photos', async () => {
        const {run} = fixtures('photo')
        const place = (await run('detail',{id:'0'})).place
        expect(place).toMatchObject({
            myRated:false,partnerRated:true,partnerReview:null,average:null,
            commonTags:[],photos:[],thumbnail:null,canUndo:false,
        })
        await run('review',cafeReview)
        const complete = (await run('detail',{id:'0'})).place
        expect(complete).toMatchObject({photos:[{id:'peer',mine:false}],thumbnail:'peer',average:4.8})
        expect((await run('deletePhoto',{id:'0',photoId:'peer'})).ok).toBe(false)
        await run('deleteReview',{id:'0'})
        const home=await run('list',{kind:'visited',filter:'all',offset:0})
        expect(home.items?.[0]).toMatchObject({photos:[],thumbnail:null,partnerReview:null,average:null})
        await run('review',cafeReview)
        expect((await run('detail',{id:'0'})).place?.thumbnail).toBe('peer')
    })
    it('keeps the ten upload slots independent of partner photos',async()=>{
        const {upload,run}=fixtures('compare')
        for(let i=1;i<10;i++) expect((await upload(photoInput())).ok).toBe(true)
        expect(await upload(photoInput())).toMatchObject({ok:false,error:'photo_limit'})
        expect((await run('detail',{id:'0'})).place?.photos).toHaveLength(11)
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
