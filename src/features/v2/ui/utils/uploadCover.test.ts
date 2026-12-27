import { expect, it } from 'vitest'
import { uploadBatch } from './uploadCover'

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
