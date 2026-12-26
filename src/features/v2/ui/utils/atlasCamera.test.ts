import {describe, expect, it, vi} from 'vitest'
import type { Map as LibreMap } from 'maplibre-gl'
import { REGION_NAMES } from '../const/map.const'
import type { Located } from '../types/map.types'
import { countryVisible, inView, nationwide, regionCamera, reveal } from './atlasCamera'

describe('지도 카메라',()=>{
    it.each([[328,360],[358,390],[500,620]])('전국과 지역의 배율을 구분한다 (%i x %i)',(width,height)=>{
        const camera=nationwide(width,height)
        expect(countryVisible(camera.zoom,false)).toBe(true)
        for (const name of REGION_NAMES) {
            const target=regionCamera(name,width,height)
            expect(target.zoom).toBeGreaterThan(7)
            expect(countryVisible(target.zoom,true)).toBe(false)
        }
    })
    it('확대와 축소의 전환 구간에서 작은 배율 변화로 전국과 지역이 뒤집히지 않는다',()=>{
        let country=true
        const modes=[5.1,6.5,6.97,6.98,7.2,6.98,6.5,6.49,6.52,6.97].map(zoom=>{
            country=countryVisible(zoom,country)
            return country
        })
        expect(modes).toEqual([true,true,true,false,false,false,false,true,true,true])
    })
    it('인접 지역은 보이는 범위로만 판정한다',()=>{
        const width=328,height=360
        const view={width,height,camera:regionCamera('대구',width,height)}
        expect(inView({longitude:128.74,latitude:35.82,region:'경북'} as Located,view)).toBe(true)
        expect(inView({longitude:126.97,latitude:37.56,region:'서울'} as Located,view)).toBe(false)
    })
    it('먼 지역 전환은 flyTo를 사용하고 동작 줄이기에서는 즉시 이동한다',()=>{
        const map={stop:vi.fn(),flyTo:vi.fn(),jumpTo:vi.fn(),easeTo:vi.fn(),getZoom:()=>8,
            project:()=>({dist:()=>1120}),getCenter:()=>[128,36],getContainer:()=>({clientWidth:328})}
        const target=regionCamera('서울',328,360)
        try {
            for (const matches of [true,false]) {
                vi.stubGlobal('matchMedia',()=>({matches}))
                reveal(map as unknown as LibreMap,target,'서울')
            }
            expect(map.stop).toHaveBeenCalledTimes(2)
            expect(map.flyTo).toHaveBeenCalledTimes(1)
            expect(map.jumpTo).toHaveBeenCalledWith(target,{atlasRegion:'서울'})
            expect(map.easeTo).not.toHaveBeenCalled()
        } finally { vi.unstubAllGlobals() }
    })
})
