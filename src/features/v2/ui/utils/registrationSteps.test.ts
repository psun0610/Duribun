import { describe, expect, it } from 'vitest'
import type { Hit } from '../../types'
import { displayedCategory, keyword, manualAddress, placeInput, scopedResults, validEntry } from './registrationSteps'

const entry = {region:'대구', name:'우리의 떡볶이'}
const hit:Hit = {
    address:'대구 중구', roadAddress:'대구 중구 중앙로 10', providerId:'42', providerUrl:'https://place.map.kakao.com/42',
    name:'가게 중앙점', token:'branch', category:'restaurant', categoryHint:'음식점', latitude:35.81, longitude:128.57,
}
const choice = {hit, query:keyword(entry)}

describe('세 단계 장소 등록', ()=>{
    it('지역과 독립적으로 작성한 제목을 유지하고 지점 확인에만 검색 결과를 사용한다',()=>{
        expect(validEntry({...entry, name:'   '})).toBe(false)
        expect(validEntry({...entry, region:'퍼스'})).toBe(false)
        const result = placeInput(entry, choice)
        expect(result).toMatchObject({userPlaceName:entry.name,userRegionCode:'대구',query:'대구 우리의 떡볶이',
            providerId:'42',autoCategory:true})
        expect(result).not.toHaveProperty('latitude')
        expect(result).not.toHaveProperty('longitude')
    })
    it('같은 지점이라도 검색 조건이 바뀌면 연결을 다시 확인한다',()=>{
        expect(placeInput({...entry,name:'다른 이름'},choice)).toBeUndefined()
        expect(placeInput({...entry,region:'부산'},choice)).toBeUndefined()
        expect(placeInput(entry,{...choice,hit:{...hit,roadAddress:'부산 중구'}})).toBeUndefined()
        expect(placeInput({...entry,name:'  '+entry.name+' '},choice)).toBeTruthy()
    })
    it('지점별 추천과 직접 고른 분류를 구분한다',()=>{
        expect(displayedCategory(hit)).toBe('restaurant')
        expect(displayedCategory({...hit,category:'activity'})).toBe('activity')
        expect(displayedCategory(hit,'cafe')).toBe('cafe')
        expect(placeInput(entry,choice,'pending')).toMatchObject({category:'pending'})
        expect(placeInput(entry,choice,'cafe')).not.toHaveProperty('autoCategory')
    })
    it('직접 등록에 이전 검색 결과를 섞지 않고 주소 없는 시도와 확인한 주소를 구분한다',()=>{
        expect(manualAddress('대구','중구 중앙로 10')).toBe('대구 중구 중앙로 10')
        expect(placeInput(entry,{address:'부산 중구',resolved:true})).toBeUndefined()
        expect(placeInput(entry,{address:'대구 중구',resolved:false})).toBeUndefined()
        expect(placeInput(entry,{address:'대구',resolved:false})).toEqual({
            name:entry.name,userPlaceName:entry.name,userRegionCode:'대구',address:'대구',resolved:false,category:'pending'})
    })
    it('다른 시도의 동명 지점과 중복 행을 제외한다',()=>{
        const other={...hit,roadAddress:'서울 종로구',providerId:'99'}
        const first=scopedResults(undefined,{ok:true,hits:[hit,other],nextPage:2},'대구')
        expect(scopedResults(first,{ok:true,hits:[hit]},'대구').hits).toEqual([hit])
    })
})
