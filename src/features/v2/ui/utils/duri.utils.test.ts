import { describe,expect,it } from 'vitest'
import { speechPosition, walkPoint } from './duri.utils'

describe('두리 산책 목적지',()=>{
    it('두 마리의 발과 누르는 영역이 모두 지도 안에 머문다',()=>{
        for (const width of [288,328,358,560]) {
            const pin={x:width/2,y:112}
            for (const x of [0,pin.x,width]) {
                const center=walkPoint(x,154,width,240,[pin],28)
                expect(center.x-56).toBeGreaterThanOrEqual(0)
                expect(center.x+56).toBeLessThanOrEqual(width)
                for (const offset of [-28,28]) {
                    expect(Math.abs(center.x+offset-pin.x)<53 && center.y<114 && center.y+60>61).toBe(false)
                }
            }
        }
    })
    it('다른 두리 때문에 옆자리가 좁은 경우 말풍선을 위로 보낸다',()=>{
        const rect=(left:number,top:number,width:number,height:number):DOMRect=>({
            left,top,width,height,right:left+width,bottom:top+height,x:left,y:top,toJSON:()=>({}),
        })
        const point=speechPosition(rect(0,0,300,248),rect(110,90,56,56),rect(0,0,96,54),[rect(166,90,56,56),rect(40,90,56,56)])
        expect(point).toEqual({left:90,top:31,side:'above'})
    })
    it('한 핀 주변의 두 탭을 각각 다른 지점으로 처리한다',()=>{
        const pins=[{x:165,y:128}]
        expect(walkPoint(86,168,330,264,pins)).toEqual({x:86,y:134})
        expect(walkPoint(230,165,330,264,pins)).toEqual({x:230,y:131})
        expect(walkPoint(255,165,330,264,pins).x).toBeLessThanOrEqual(240)
    })
    it('왼쪽 아래까지 걸어가고 핀과 지도 버튼, 하단 출처를 가리지 않는다',()=>{
        const pins=[{x:155,y:135}]
        expect(walkPoint(16,206,344,264,pins)).toEqual({x:38,y:172})
        for(const [x,y] of [[0,0],[344,278],[157,132],[16,206]]){
            const p=walkPoint(x,y,344,264,pins)
            expect(p.x).toBeGreaterThanOrEqual(38)
            expect(p.x).toBeLessThanOrEqual(306)
            expect(p.y).toBeGreaterThanOrEqual(46)
            expect(p.y).toBeLessThanOrEqual(174)
            expect(Math.abs(p.x-155)<53 && p.y<137 && p.y+60>84).toBe(false)
        }
    })
})
