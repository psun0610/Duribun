import { describe, expect, it } from 'vitest'

import type { Camera, Located } from '../types/map.types'
import { REGION_NAMES } from '../const/map.const'
import { AREA_LABELS } from '../const/visitMarkers.const'
import { groupName, visitMarkers } from './visitMarkers'

const place = (region:string, longitude:number, index=0):Located => ({
    id:region+index, region, longitude, latitude:35.87, date:null, name:region, address:region,
    kind:'visited', category:'activity', version:1, mine:false, partner:false, myRated:false, partnerRated:false, thumbnail:null,
})
const camera:Camera = {center:[128.7,35.87],zoom:7.5}
const daegu = Array.from({length:9},(_,i)=>place('대구',128.6+i*.001,i))
const north = [place('경북',128.75),place('경북',128.8,1),place('경북',128.81,2)]

describe('atlas markers',()=>{
    it('shows 17 province names and no individual pins in overview',()=>{
        expect(Object.keys(AREA_LABELS).sort()).toEqual([...REGION_NAMES].sort())
        expect(visitMarkers(daegu,camera,390,400,true)).toEqual([])
    })
    it('keeps a border visit with its province even if the other group is close',()=>{
        const markers = visitMarkers([...daegu,...north],camera,390,400,false)
        expect(markers.map(groupName)).toEqual(['대구','경북'])
        expect(markers.map(m=>m.places.length)).toEqual([9,3])
    })
    it('keeps both names when two targets occupy the same point',()=>{
        const markers = visitMarkers([daegu[0],place('경북',128.6)],camera,390,400,false)
        expect(markers).toHaveLength(1)
        expect(groupName(markers[0])).toBe('대구 경북')
    })
    it('expands to individual pins without including visits outside the viewport',()=>{
        const markers = visitMarkers([daegu[0],...north],{center:[128.8,35.87],zoom:13},390,400,false)
        expect(markers.map(m=>m.places)).toEqual([[north[1]],[north[2]]])
    })
})
