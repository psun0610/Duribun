import { expect, it, vi } from 'vitest'

import type { Place } from '../../types'
import type { Session } from '../types/ui.types'
import { retainedPhotos, saveReviewDraft, type ReviewJob } from './saveReviewDraft'

function fixture() {
    const job:ReviewJob = {
        place:{
            id:'place',version:12,
            photos:[{id:'pin',mine:false,cover:true},{id:'old',mine:true}],
        } as Place,
        input:{id:'place',version:12,comment:'산책',photoCategories:{old:'place'},photoConsents:{old:true}},
        pending:[
            {id:'b',file:new File(['b'],'b.jpg'),included:false,cover:false,capturedOn:'2026-12-01'},
            {id:'a',file:new File(['a'],'a.jpg'),included:true,cover:true},
        ],
    }
    const save = vi.fn<Session['save']>(async (action,_,file) =>
        action==='upload' ? {ok:true,photoId:file?.name} : {ok:true})
    const session = {save} as unknown as Session
    return {job,save,session}
}

it('uses only server IDs, preserves the pinned photo and separates order from consent', async () => {
    const {job,save,session} = fixture()
    expect(await saveReviewDraft(session,job)).toEqual({ok:true})
    expect(save.mock.calls).toEqual([
        ['upload',{id:'place',capturedOn:'2026-12-01'},job.pending[0].file],
        ['upload',{id:'place',capturedOn:undefined},job.pending[1].file],
        ['orderPhotos',{id:'place',version:14,photoIds:['pin','b.jpg','a.jpg','old']}],
        ['setCover',{id:'place',version:15,photoId:'a.jpg'}],
        ['review',{...job.input,version:12,photoCategories:{old:'place','a.jpg':'private','b.jpg':'private'},
            photoConsents:{old:true,'a.jpg':true,'b.jpg':false}}],
    ])
    expect(job.input.photoConsents).toEqual({old:true})
    expect(await saveReviewDraft(session,job)).toEqual({ok:true})
    expect(save).toHaveBeenCalledTimes(5)
})

it('saves a text-only review without extra writes', async () => {
    const {job,session,save} = fixture()
    job.pending = []
    await saveReviewDraft(session,job)
    expect(save.mock.calls).toEqual([['review',job.input]])
})

it.each([1,2,3,4])('retries only from the failed operation at index %i',async index => {
    const {job,session,save} = fixture()
    for(let i=0;i<index;i++) save.mockResolvedValueOnce({ok:true,photoId:'id-'+i})
    save.mockResolvedValueOnce({ok:false,error:'unknown'})
    expect(await saveReviewDraft(session,job)).toEqual({ok:false,error:'unknown'})
    expect(save).toHaveBeenCalledTimes(index+1)
    expect(await saveReviewDraft(session,job)).toEqual({ok:true})
    expect(save.mock.calls[index]).toEqual(save.mock.calls[index+1])
    expect(save.mock.calls.at(-1)?.[1].version).toBe(12)
    expect(save).toHaveBeenCalledTimes(6)
})

it('does not mask another edit from the same author during an unpinned upload',async()=>{
    const {job,session,save}=fixture()
    job.pending=job.pending.slice(0,1)
    save.mockResolvedValueOnce({ok:true,photoId:'new'})
    save.mockImplementationOnce(async (_,input)=>Number(input.version)<13 ?
        {ok:false,error:'conflict'} : {ok:true})
    expect(await saveReviewDraft(session,job)).toEqual({ok:false,error:'conflict'})
    expect(save.mock.calls.at(-1)?.[1].version).toBe(12)
})

it('keeps a newer shared cover and order after reopening a failed review',async()=>{
    const {job,session,save}=fixture()
    save.mockImplementation(async(action,_,file)=>action==='review'?{ok:false,error:'conflict'}:
        {ok:true,photoId:file?.name})
    await saveReviewDraft(session,job)
    const place={...job.place,version:19,photos:[
        {id:'other',mine:false,cover:true},{id:'a.jpg',mine:true},{id:'b.jpg',mine:true},
    ]} as Place
    const retained=retainedPhotos(job,place.photos!)
    expect(retained[0].capturedOn).toBe('2026-12-01')
    save.mockClear().mockResolvedValue({ok:true})
    expect(await saveReviewDraft(session,{place,retained,pending:[],input:{id:place.id,version:19}})).toEqual({ok:true})
    expect(save.mock.calls.map(([action])=>action)).toEqual(['review'])
})

it('does not retry a committed upload with an absent ID or assign the wrong sharing scope',async()=>{
    const {job,session,save} = fixture()
    save.mockResolvedValueOnce({ok:true})
    for (let i=0;i<2;i++) expect(await saveReviewDraft(session,job)).toEqual({ok:false,error:'conflict'})
    expect(save).toHaveBeenCalledTimes(1)
})

it('stops on a version conflict without advancing to the next write',async()=>{
    const {job,session,save} = fixture()
    job.pending = job.pending.slice(1)
    save.mockResolvedValueOnce({ok:true,photoId:'new'}).mockResolvedValueOnce({ok:false,error:'conflict'})
    expect(await saveReviewDraft(session,job)).toEqual({ok:false,error:'conflict'})
    expect(save.mock.calls[1]).toEqual(['setCover',{id:'place',photoId:'new',version:13}])
    expect(save).toHaveBeenCalledTimes(2)
})

it('ignores concurrent submissions and stops additional uploads after an account switch',async()=>{
    const {job,session,save} = fixture()
    job.isActive = () => save.mock.calls.length===0
    const first = saveReviewDraft(session,job)
    expect(await saveReviewDraft(session,job)).toEqual({ok:false,error:'busy'})
    expect(await first).toEqual({ok:false,error:'unauthorized'})
    expect(save).toHaveBeenCalledTimes(1)
})
