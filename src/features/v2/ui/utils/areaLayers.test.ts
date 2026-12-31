import { readFileSync } from 'node:fs'
import type { Map as LibreMap } from 'maplibre-gl'
import { describe, expect, it } from 'vitest'

import { THEMES } from '@/lib/themes'
import { REGION_NAMES } from '../const/map.const'
import type { Point } from '../types/map.types'
import { areaAt, indexAreas, paintAreas, regionAt, regionBounds, visibleRegions } from './areaLayers'

const areas=indexAreas(JSON.parse(readFileSync('public/maps/ux17/sido-20260201.json','utf8')))

describe('시도 경계',()=>{
    it('17개 지역의 지형과 이름만 보관하고 닫힌 다각형을 사용한다',()=>{
        expect([...areas.index.keys()].sort()).toEqual([...REGION_NAMES].sort())
        for (const feature of areas.geo.features) expect(Object.keys(feature.properties)).toEqual(['region'])
        for (const parts of areas.index.values()) {
            for (const {rings} of parts) for (const ring of rings) {
                expect(ring.length).toBeGreaterThanOrEqual(4)
                expect(ring[0]).toEqual(ring[ring.length-1])
            }
        }
    })

    it('경기도 내부의 서울과 도서 지역, 바다를 구분한다',()=>{
        expect(regionAt(areas,[126.978,37.5665])).toBe('서울')
        expect(regionAt(areas,[127.0286,37.2636])).toBe('경기')
        expect(regionAt(areas,[130.88,37.5])).toBe('경북')
        expect(regionBounds(areas,'경북')[2]).toBeGreaterThan(131)
        expect(regionAt(areas,[124,35])).toBe('')
    })

    it('경계 9px 안에서 탭을 유지하고 해안 50px 안에서는 가까운 지역을 고른다',()=>{
        const box=(region:string,x:number)=>({
            type:'Feature' as const,properties:{region},
            geometry:{type:'Polygon' as const,coordinates:[[[x,0],[x+100,0],[x+100,100],[x,100],[x,0]] as Point[]]},
        })
        const data=indexAreas({type:'FeatureCollection',features:REGION_NAMES.map((name,i)=>box(name,i*100))})
        const location=(x:number,y:number)=>({toArray:()=>[x,y]})
        const camera=(x:number)=>({
            getCenter:()=>location(x,50),project:()=>({x,y:50}),
            unproject:([u,v]:Point)=>location(u,v),
        }) as unknown as LibreMap
        const [first,next]=REGION_NAMES
        expect(areaAt(camera(106),data,first)).toBe(first)
        expect(areaAt(camera(110),data,first)).toBe(next)
        expect(areaAt(camera(-35),data,next)).toBe(first)
        expect(areaAt(camera(-51),data,next)).toBe('')
    })

    it('카메라와 선택 지역을 유지하고 테마 전환 시 경계 소스를 재사용한다',()=>{
        let sources=0
        const colors=new Map<string,string>()
        const states=new Map<string,object>()
        const map={
            addSource:()=>sources++, getSource:()=>sources,
            addLayer:({id,paint}:{id:string;paint:Record<string,string>})=>colors.set(id,paint['line-color']),
            getPaintProperty:(id:string)=>colors.get(id),
            setPaintProperty:(id:string,key:string,color:string)=>colors.set(id,color),
            getFeatureState:({id}:{id:string})=>states.get(id)??{},
            setFeatureState:({id}:{id:string},value:object)=>states.set(id,value),
        } as unknown as LibreMap
        const counts={인천:1,경북:3,서울:5,대구:8}
        paintAreas(map,areas,counts,'대구')
        expect(states.get('대구')).toEqual({shade:'#ff6b9d',selected:true,quiet:false,inner:false})
        expect(states.get('경북')).toEqual({shade:'#ffbdd1',selected:false,quiet:true,inner:false})
        expect(states.get('인천')).toMatchObject({shade:'#ffdee7'})
        expect(states.get('서울')).toMatchObject({shade:'#ff95b6'})
        for (const theme of ['green','sky','black','pink'] as const) {
            paintAreas(map,areas,counts,'대구',theme)
            const {steps}=THEMES[theme]
            expect(colors.get('area-selected')).toBe(THEMES[theme].ink)
            expect(colors.get('area-detail')).toBe(THEMES[theme].ink)
            expect(colors.get('area-rim')).toBe('#ffffff')
            expect(colors.get('area-inner-rule')).toBe('#617f79')
            expect(states.get('인천')).toMatchObject({shade:steps[0]})
            expect(states.get('경북')).toMatchObject({shade:steps[1]})
            expect(states.get('서울')).toMatchObject({shade:steps[2]})
            expect(states.get('대구')).toEqual({shade:steps[3],selected:true,quiet:false,inner:false})
            expect(states.get('전남')).toEqual({shade:'#fff0e6',selected:false,quiet:true,inner:false})
        }
        for (const [province,city] of [['경북','대구'],['경기','서울'],['전남','광주']]) {
            paintAreas(map,areas,{},province)
            expect(states.get(city)).toMatchObject({inner:true,selected:false,quiet:true})
            paintAreas(map,areas,{},city)
            expect(states.get(city)).toMatchObject({inner:false,selected:true,quiet:false})
            expect(states.get(province)).toMatchObject({inner:false,selected:false,quiet:true})
        }
        paintAreas(map,areas,{},'')
        expect(states.get('대구')).toEqual({shade:'#fff0e6',selected:false,quiet:false,inner:false})
        expect(sources).toBe(1)
    })
})

it('selects only provinces intersecting the camera, even across a hole or coast',()=>{
    expect(visibleRegions(areas,[126.96,37.55,127.0,37.58])).toEqual(new Set(['서울']))
    expect(visibleRegions(areas,[126.94,37.5,127.08,37.72])).toEqual(new Set(['서울','경기']))
    expect(visibleRegions(areas,[126.5,37.43,127.08,37.72])).toEqual(new Set(['서울','경기','인천']))
    expect(visibleRegions(areas,[125,36,125.01,36.01]).size).toBe(0)
})
