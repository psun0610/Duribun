import { afterEach, expect, it, vi } from 'vitest'

import { maxPhotoBytes } from '../../types'
import { preparePhoto } from './photo.utils'

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

const file = (type:string, name='photo.jpg') => new File(['photo'],name,{type})

function browser(width:number, height:number) {
    const decode = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('Image',class {
        naturalWidth = width
        naturalHeight = height
        decode = decode
        removeAttribute = vi.fn()
    })
    const drawImage = vi.fn()
    const toBlob = vi.fn((receive:(blob:Blob|null)=>void,type:string)=>receive(new Blob(['image'],{type})))
    const canvas = {width:0,height:0,getContext:()=>({drawImage}),toBlob}
    vi.stubGlobal('document',{createElement:()=>canvas})
    vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:preview')
    const release = vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{})
    return {canvas,drawImage,toBlob,decode,release}
}

it('rejects video without decoding, and keeps an original within limits',async()=>{
    const {decode,drawImage,release} = browser(8000,8000)
    expect(await preparePhoto(file('video/mp4','clip.mp4'))).toHaveProperty('error')
    const original=file('image/jpeg')
    expect(await preparePhoto(original)).toEqual({file:original})
    expect(decode).toHaveBeenCalledTimes(1)
    expect(drawImage).not.toHaveBeenCalled()
    expect(release).toHaveBeenCalledWith('blob:preview')
})

it('steps down to 1440 for large photos and frees the canvas',async()=>{
    const {canvas,drawImage,toBlob}=browser(9000,7500)
    toBlob.mockImplementationOnce(cb=>cb(null)).mockImplementationOnce(cb=>cb(null))
    const result=await preparePhoto(file('image/png','photo.png'))
    expect(result).toHaveProperty('file.type','image/webp')
    expect(drawImage.mock.calls.map(call=>call[3])).toEqual([2560,1920,1440])
    expect(canvas.width).toBe(0)
})

it('reduces files above 10 MiB and never upscales HEIC',async()=>{
    const {drawImage,decode,release}=browser(1200,1600)
    const original=file('image/jpeg')
    Object.defineProperty(original,'size',{value:maxPhotoBytes+1})
    expect(await preparePhoto(original)).toHaveProperty('file.type','image/jpeg')
    expect(await preparePhoto(file('image/heic','a.heic'))).toHaveProperty('file.type','image/jpeg')
    expect(drawImage.mock.calls.map(call=>call.slice(-2))).toEqual([[1200,1600],[1200,1600]])
    decode.mockRejectedValueOnce(new Error())
    expect(await preparePhoto(file('image/heif','b.heif'))).toHaveProperty('error')
    expect(release).toHaveBeenCalledTimes(3)
})
