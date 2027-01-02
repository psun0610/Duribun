import { expect, it, vi } from 'vitest'
import type { PendingPhoto, Session } from '../types/ui.types'
import { saveVisitPhotos, type VisitUpload } from './revisitPhotos'

it('resumes the same visit in photo order without sending a saved file twice',async()=>{
    const save=vi.fn().mockResolvedValueOnce({ok:true,photoId:'a'}).mockResolvedValueOnce({ok:false,error:'invalid'})
        .mockResolvedValueOnce({ok:true,photoId:'b'}).mockResolvedValue({ok:true})
    const session={save,check:(result:unknown)=>result,api:{run:async()=>({ok:true,place:{id:'new',version:3}})}} as unknown as Session
    const photos=[{id:'one',included:false},{id:'two',included:true}] as PendingPhoto[]
    const progress:VisitUpload={ids:[]}
    expect(await saveVisitPhotos(session,'new',photos,progress)).toBeTruthy()
    expect(progress.ids).toEqual(['a'])
    expect(await saveVisitPhotos(session,'new',photos,progress)).toBeUndefined()
    expect(save.mock.calls.map(([action])=>action)).toEqual(['upload','upload','upload','orderPhotos','updatePlace'])
    expect(save).toHaveBeenCalledWith('orderPhotos',{id:'new',version:5,photoIds:['a','b']})
    expect(save).toHaveBeenCalledWith('updatePlace',{id:'new',version:6,photoConsents:{b:true}})
})
