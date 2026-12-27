import { expect, it } from 'vitest'
import { uploadBatch } from './uploadCover'
import { movePhoto } from './photoOrder'

it('keeps a pinned cover and maps the arranged files to successful uploads',()=>{
    const old=[{id:'pinned',cover:true},{id:'other'}]
    const draft=[{id:'a',included:true},{id:'b',included:false}]
    const moved=movePhoto(draft,1,0)
    expect(moved[0]).toBe(draft[1])
    const batch=uploadBatch(5,old)
    moved.forEach(item=>batch.added(item.id,'uploaded-'+item.id))
    expect(batch.order()).toEqual({version:7,photoIds:['pinned','uploaded-b','uploaded-a','other']})
    batch.added('missing')
    expect(batch.order()).toBeUndefined()
})

it('pairs a successful photo with the original revision and only our own uploads',()=>{
    const batch=uploadBatch(18)
    batch.added('draft-b','photo-2')
    batch.added('draft-a','photo-1')
    expect(batch.selection('draft-b')).toEqual({photoId:'photo-2',version:20})
    expect(batch.selection('draft-a')).toEqual({photoId:'photo-1',version:20})
    expect(batch.selection('excluded')).toBeUndefined()
})

it('keeps completed uploads across partial retries and never substitutes a missing ID',()=>{
    const batch=uploadBatch(5)
    batch.added('draft-a','photo-1')
    expect(batch.selection('failed')).toBeUndefined()
    batch.added('draft-a','photo-1')
    batch.added('failed','photo-2')
    batch.added('unknown')
    expect(batch.selection('unknown')).toBeUndefined()
    expect(batch.selection('failed')).toEqual({photoId:'photo-2',version:8})
})
