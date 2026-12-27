import { expect, it } from 'vitest'
import type { Place } from '../types'
import { HomePhotoHint } from './HomePhotoHint'

const row:Place = {
    id:'a',version:1,kind:'visited',name:'기록',address:'',date:null,category:'restaurant',
    region:'',mine:true,partner:false,myRated:true,partnerRated:true,average:4,thumbnail:'v2/a/image.webp',
}
const render = (items:Place[]) => HomePhotoHint({visits:Promise.resolve({
    userId:'me',coupleId:'pair',priority:[],snapshot:{ok:true,items},
})})

it('hints only the authorized thumbnail shown in the default podium',async()=>{
    expect(await HomePhotoHint({visits:Promise.resolve(null)})).toBeNull()
    expect(await render([{...row,myRated:false},{...row,category:'cafe'},{...row,thumbnail:null}])).toBeNull()
    expect(await render([row,{...row,average:5,thumbnail:null}])).toMatchObject({
        props:{href:'/api/photo?path=v2%2Fa%2Fimage.webp&thumb=1',as:'image',fetchPriority:'high'},
    })
})
