import { expect, it } from 'vitest'
import type { Photo, Place } from '../../types'
import { venueAlbum, visitTiles, visitChronology } from './venueAlbum'

const photo=(id:string):Photo=>({id,path:id,mine:true})
it('retains the latest visit first, even when an older visit is selected',()=>{
    const place={id:'old',version:7,photos:[photo('x'),photo('y')],thumbnail:'y',visits:[
        {id:'new',version:4,photos:[photo('a'),photo('b')],thumbnail:'b'},
        {id:'old',version:7,photos:[]}
    ]} as Place
    const album=venueAlbum(place)
    expect(album.photos.map(x=>x.id)).toEqual(['b','a','y','x'])
    expect(album.owners.get('b')).toMatchObject({id:'new',version:4})
    expect(album.owners.get('x')).toMatchObject({id:'old',version:7})
    expect(album.visits.get('old')?.map(x=>x.id)).toEqual(['y','x'])
})
it('does not re-use the active visit history when photos are withdrawn',()=>{
    const place={id:'old',version:7,photos:[] as Photo[],visits:[{id:'old',date:null,version:6,photos:[photo('removed')]}]} as Place
    expect(venueAlbum(place).photos).toEqual([])
})

it.each([1,2,3,4,5,8,20])('fits the available %i columns and counts only hidden photos',capacity=>{
    for (const n of [0,1,3,5,10,20]){
        const tiles=visitTiles(Array.from({length:n},(_,i)=>photo(String(i))),capacity)
        expect(tiles).toHaveLength(Math.min(n,capacity))
        if(n) expect(tiles.at(-1)).toEqual({photo:photo(String(tiles.length-1)),more:n-tiles.length})
    }
})

it('uses the visit date even when a repeat visit is backdated and dates change',()=>{
    const newer={id:'original',date:'2027-01-02',optionalRevisit:false}
    const earlier={id:'backdated',date:'2027-01-01',optionalRevisit:true}
    const unknown={id:'unknown',date:null}
    const input=[earlier,unknown,newer]
    const {visits,first}=visitChronology(input)
    expect(visits).toEqual([newer,earlier,unknown])
    expect(first).toBe(earlier)
    expect(earlier.optionalRevisit).toBe(true)
    expect(visitChronology([newer,{...earlier,date:'2027-01-03'}]).first).toBe(newer)
    expect(visitChronology([earlier]).first).toBe(earlier)
    expect(input[0]).toBe(earlier)
})
it('uses time within a day and keeps one first visit if dates are unavailable',()=>{
    const a={id:'a',date:'2027-01-01',visitTime:'09:30'}
    const b={...a,id:'b',visitTime:'17:00'}
    expect(visitChronology([a,b]).first).toBe(a)
    expect(visitChronology([{id:'only',date:null}]).first?.id).toBe('only')
})
