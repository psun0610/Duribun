import { describe, expect, it } from 'vitest'

import type { Place } from '../../types'
import type { Located, MapScene } from '../types/map.types'
import { compareRegions, REGION_NAMES } from '../const/map.const'
import { closest, district, frame, hasPin, isLocated, datedVisits, markers, province, regionOf, visitsByDate, walkingStops } from './map.utils'
import { visitMarkers } from './visitMarkers'
import { mapStyle } from './mapStyle.utils'

const pin = (id:string, date:string|null, longitude=129.11, latitude=35.15):Located => ({
    id, date, longitude, latitude, name:id, region:'부산', address:'부산광역시 수영구', kind:'visited',
    category:'activity', version:1, mine:false, partner:false, myRated:false, partnerRated:false, thumbnail:null,
})
const today='2026-12-25'
const oldest=pin('a','2026-11-01',126.98,37.58)
const busan=pin('b',today)
const unknown=pin('unknown',null)

describe('location preview',()=>{
    it('frames the neighbourhood without changing the manual picker or coordinates',()=>{
        const scene={region:'',pins:[],start:busan}
        const camera=frame({...scene,mode:'preview'},346,200)
        expect(camera).toEqual({center:[129.11,35.15],zoom:14})
        expect(frame({...scene,mode:'pick'},346,200).zoom).toBe(16)
        expect(frame({...scene,focus:busan,mode:'map'},346,390)).toEqual({...camera,zoom:14.5})
    })
})

describe('home walk',()=>{
    it('chooses dated visits first, even when another record was created later',()=>{
        const records:Place[]=[unknown,oldest,busan,pin('future','2027-01-01'),pin('invalid','2026-11-31'),
            {...busan,id:'candidate',kind:'candidate'}]
        const sorted=visitsByDate(records)
        expect(sorted.at(-1)).toEqual(unknown)
        expect(datedVisits(sorted,today)[0]).toEqual(busan)
        expect(datedVisits([unknown],today)[0]).toBeUndefined()
    })
    it('does not invent, reuse or borrow a missing location',()=>{
        const latest={...busan,longitude:null}
        expect(datedVisits([latest,oldest],today)[0]).toEqual(latest)
        expect(isLocated(latest)).toBe(false)
        expect([{}, {latitude:0,longitude:0}, {latitude:38,longitude:133}].some(hasPin)).toBe(false)
        expect(hasPin({latitude:37.24,longitude:131.86})).toBe(true)
    })
    it('ignores stale coordinates if live lookup failed',()=>{
        const stale:Place={...busan,live:'missing'}
        expect(datedVisits([stale,oldest],today)[0]).toEqual(stale)
        expect([busan,{...stale,id:'hidden'}].filter(isLocated)).toEqual([busan])
        expect(isLocated({...busan,live:'found'})).toBe(true)
    })
    it('starts at the latest position and shows visits beyond the old nearby limit when exploring',()=>{
        const pins=[busan,pin('far',today,129.142),pin('near',today,129.111),pin('next',today,129.115),oldest]
        const home=frame({mode:'home',pins,region:'',focus:busan},328,264)
        expect(home).toEqual({center:[129.11,35.15],zoom:13.25})
        const local=visitMarkers(pins,{...home,zoom:11.5},328,264,false)
        expect(local.flatMap(m=>m.places)).toHaveLength(4)
        const seoul=visitMarkers(pins,{...home,center:[126.98,37.58]},328,264,false)
        expect(seoul[0].places).toEqual([oldest])
        expect(closest([{x:80,y:115},{x:80,y:170}],{x:79,y:172})).toBe(1)
    })
    it('positions the mascot below neighboring pins on narrow screens',()=>{
        const points=[{x:183,y:101},{x:143,y:143},{x:214,y:167}]
        const stops=walkingStops(points,264)
        expect(stops[0].y).toBeGreaterThan(points[2].y)
        expect(stops[0].y+72).toBeLessThan(248)
    })
    it('keeps all collocated visits available as one atlas group',()=>{
        const scene:MapScene={mode:'home',region:'',focus:busan,pins:[busan,pin('d',today),pin('e',today)]}
        const stops=visitMarkers(scene.pins,frame(scene,328,264),328,264,false)
        expect(stops).toHaveLength(1)
        expect(stops[0].places).toEqual(scene.pins)
    })
})

describe('national atlas',()=>{
    it('recognizes all 17 regions, including renamed provinces and city districts',()=>{
        expect(REGION_NAMES).toHaveLength(17)
        expect(REGION_NAMES.map(province)).toEqual(REGION_NAMES)
        expect(province('강원특별자치도')).toBe('강원')
        expect(province('전라북도 전주시')).toBe('전북')
        expect(province('광주시')).toBe('광주')
        expect(province('광주광역시')).toBe('광주')
        expect(province('광주리')).toBe('')
        expect(regionOf(busan)).toBe('부산')
        expect(district({...busan,address:'경기도 수원시 팔달구 매산로'})).toBe('수원시 팔달구')
    })
    it('aggregates by province and centers explicit focus on the pin',()=>{
        const scene:MapScene={mode:'map',region:'',pins:[busan,unknown]}
        const nation=frame(scene,358,390)
        expect(markers(scene,nation,358,390).map(p=>p.places.length)).toEqual([2])
        expect(frame({...scene,focus:busan},358,390).center).toEqual([busan.longitude,busan.latitude])
    })
    it('uses only first party tile URLs and local rendering',()=>{
        const style=mapStyle('https://example.org')
        expect(style.sources.land).toMatchObject({type:'vector',tiles:['https://example.org/api/tiles/{z}/{x}/{y}']})
        expect(style.glyphs).toBeUndefined()
        expect(style.sprite).toBeUndefined()
    })
})

it('keeps the same province order for full menus and filtered subsets',()=>{
    expect(REGION_NAMES).toEqual('서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' '))
    expect(['제주','부산','','서울','경기'].sort(compareRegions)).toEqual(['서울','부산','경기','제주',''])
})
