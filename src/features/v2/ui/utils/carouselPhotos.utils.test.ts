import { expect, it } from 'vitest'
import { carouselPhotos } from './carouselPhotos.utils'

const photos = Array.from({length:10}, (_,i)=>({id:String(i)}))

it('connects only the lead and next image, including a single-photo album',()=>{
    expect([...carouselPhotos(photos,0,new Set())]).toEqual(['0','1'])
    expect([...carouselPhotos(photos.slice(0,1),0,new Set())]).toEqual(['0'])
})

it('keeps visited images on backtracking without preloading skipped slides on a jump',()=>{
    const first=carouselPhotos(photos,0,new Set())
    const end=carouselPhotos(photos,9,first)
    expect([...end]).toEqual(['0','1','8','9'])
    expect(carouselPhotos(photos,0,end)).toBe(end)
    expect([...carouselPhotos(photos,4,end)]).toEqual(['0','1','3','4','5','8','9'])
})

it('drops unavailable ids after reordering or losing access, including same-size replacements',()=>{
    const first=carouselPhotos(photos,0,new Set())
    const changed=carouselPhotos(photos.slice(1).reverse(),0,first)
    expect([...changed]).toEqual(['9','8','1'])
    expect([...carouselPhotos(photos.slice(2),0,first)]).toEqual(['2','3'])
})

it('prepares both adjacent photos across the fullscreen navigation boundary',()=>{
    expect([...carouselPhotos(photos,0,new Set(),true)]).toEqual(['0','1','9'])
    expect([...carouselPhotos(photos,9,new Set(),true)]).toEqual(['0','8','9'])
    expect([...carouselPhotos(photos,4,new Set(),true)]).toEqual(['3','4','5'])
    expect([...carouselPhotos(photos.slice(0,2),0,new Set(),true)]).toEqual(['0','1'])
})
