import { describe, expect, it, vi } from 'vitest'
import type { Place } from '../../types'
import type { Session } from '../types/ui.types'
import { attachPin,directPin } from './registrationPin'
import { companionParticle } from './companionParticle'
import { pictureCategory } from './SessionArtwork'

const pin={latitude:37,longitude:127}
const choice={address:'경기',resolved:false}
const record={id:'saved',kind:'visited'} as const
const context=(patch:Partial<Place>={})=>{
    const run=vi.fn().mockResolvedValue({ok:true,place:{...record,version:5,...patch}})
    const save=vi.fn().mockResolvedValue({ok:true})
    return {api:{run} as unknown as Session['api'],check:SessionCheck,save}
}
const SessionCheck:Session['check']=r=>r

describe('직접 지정한 핀',()=>{
    it('직접 선택한 유효한 위치만 받는다',()=>{
        expect(directPin(choice,'경기',pin)).toEqual(pin)
        expect(directPin({...choice,resolved:true},'경기',pin)).toBeUndefined()
        expect(directPin(choice,'서울',pin)).toBeUndefined()
        for(const latitude of [NaN,31,40])expect(directPin(choice,'경기',{...pin,latitude})).toBeUndefined()
        for(const longitude of [Infinity,123,133])expect(directPin(choice,'경기',{...pin,longitude})).toBeUndefined()
    })
    it.each(['visited','candidate'] as const)('재시도는 %s 위치만',async kind=>{
        const s=context({kind})
        s.save.mockResolvedValueOnce({ok:false,error:'conflict'})
        expect(await attachPin(s,{...record,kind},pin)).toBe(false)
        expect(await attachPin(s,{...record,kind},pin)).toBe(true)
        expect(s.api.run).toHaveBeenCalledWith('detail',{id:'saved',location:false})
        expect(s.save.mock.calls).toEqual(Array(2).fill(['updatePlace',{id:'saved',version:5,pin}]))
    })
    it('이미 저장된 같은 위치는 다시 보내지 않는다',async()=>{
        const s=context(pin)
        expect(await attachPin(s,record,pin)).toBe(true)
        expect(s.save).not.toHaveBeenCalled()
    })
    it('대상이나 위치가 다르면 덮어쓰지 않는다',async()=>{
        for(const patch of [{id:'x'},{kind:'candidate'},{version:NaN},{providerId:'k'},{live:'found'},{latitude:38,longitude:127}] as Partial<Place>[]){
            const s=context(patch)
            expect(await attachPin(s,record,pin)).toBe(false)
            expect(s.save).not.toHaveBeenCalled()
        }
    })
})
it('받침에 따라 돌보기 제목을 만든다',()=>{
    for(const [name,expected] of [['봄','봄과 하루 돌보기'],['봄이','봄이와 하루 돌보기']])
        expect(name+companionParticle(name)+' 하루 돌보기').toBe(expected)
})
it('현재 버전의 같은 자동 분류에만 그림을 적용한다',()=>{
    const p={version:1,providerId:'a',category:'pending',autoCategory:true} as Place
    const hint={version:1,providerId:'a',category:'restaurant'} as const
    expect(pictureCategory(p,hint)).toBe('restaurant')
    for(const patch of [{providerId:'b'},{version:2},{autoCategory:false},{categoryDeferred:true}])
        expect(pictureCategory({...p,...patch},hint)).toBe('pending')
    expect(pictureCategory({...p,category:'activity'},hint)).toBe('activity')
})
