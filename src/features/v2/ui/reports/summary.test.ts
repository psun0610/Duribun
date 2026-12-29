import {describe,expect,it} from 'vitest'
import type { Place } from '../../types'
import {countAt,locations,monthly,stats,taste} from './summary'

const visit=(id:string,date:string|null,extra:Partial<Place>={})=>({
    id, date, venueId:id, kind:'visited', category:'restaurant', myRated:true, partnerRated:true,
    myRating:4,partnerRating:4.5, ...extra,
} as Place)

describe('기록 리포트',()=>{
    it('방문, 장소, 날짜와 사진을 구분하고 날짜 미상은 월간 합계에서 뺀다',()=>{
        const photo={id:'1',path:'a',mine:true}
        const visits=[visit('a','2026-12-01',{photos:[photo]}),visit('b','2026-12-01'),visit('c',null),
            visit('d','2026-12-09',{venueId:'a',photos:[photo]}),visit('e','2026-11-28')]
        expect(stats(visits)).toEqual({places:4,days:3,photos:1})
        expect(monthly(visits,'2026-12').counts).toEqual({places:2,days:2,photos:1})
        expect(locations(visits).map(p=>p.id)).toEqual(['d','b','e','c'])
    })
    it('가장 최근에 함께 평가한 지점별 한 건만 취향 계산에 포함한다',()=>{
        const visits=[visit('a','2026-01-01'),visit('b','2026-01-03',{venueId:'a',myRating:5,partnerRating:5}),
            visit('c','2026-01-04',{venueId:'a',partnerRated:false}),visit('d',null,{myRating:0.5,partnerRating:5})]
        const info=taste(visits)
        expect(info.percent).toBe(50)
        expect(info.perfect.map(p=>p.id)).toEqual(['b'])
        expect(info.pairs).toHaveLength(2)
        expect(info.visits(visits[0])).toBe(3)
        expect(taste([visits[2]]).percent).toBeNull()
    })
    it('같은 속도로 시작하고 10부터 빨라지며 목표에서 멈춘다',()=>{
        expect(countAt(160,1000)).toBe(5)
        expect(countAt(320,10)).toBe(10)
        expect(countAt(320,1000)).toBe(10)
        expect(countAt(640,1000)).toBeGreaterThan(20)
        expect(countAt(1500,1000)).toBe(1000)
        expect(countAt(1500,0)).toBe(0)
    })
})
