import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Place, Result } from '../../types'
import { claimGrowth } from './growth.utils'

const session = (id:string,coupleId='couple'):Result => ({
    ok:true, coupleId, self:{id,displayName:'',email:'',avatarUrl:null},
})
const visits = (count:number):Result => ({
    ok:true, items:Array.from({length:count},(_,id):Place=>({
        id:String(id), name:'장소', address:'', region:'', category:'cafe', version:1,
        kind:'visited', date:null, mine:true, partner:false, myRated:false, partnerRated:false, thumbnail:null,
    })),
})

describe('방문 직후 성장 축하', () => {
    afterEach(() => vi.unstubAllGlobals())
    it('정확히 1, 3, 10, 20개일 때만 표시하고 취소하거나 다시 도달해도 반복하지 않는다', () => {
        const user = session('stages')
        const results = Array.from({length:22},(_,n)=>claimGrowth(user,String(n-1),visits(n))).filter(Boolean)
        expect(results).toEqual([[1,'첫발을 뗀 두리'],[3,'산책하는 두리'],[10,'탐험가 두리'],[20,'모험왕 두리']])
        expect(claimGrowth(user,'19',visits(20))).toBeUndefined()
        expect(claimGrowth(user,'2',visits(3))).toBeUndefined()
    })
    it('새로 저장한 방문이 없거나 방문 목록에 오류가 있으면 건너뛴다', () => {
        const user = session('missing')
        expect(claimGrowth(user,'0')).toBeUndefined()
        expect(claimGrowth(user,'0',{...visits(1),ok:false})).toBeUndefined()
        expect(claimGrowth(user,'1',visits(1))).toBeUndefined()
        expect(claimGrowth(user,'0',visits(1))?.[0]).toBe(1)
    })
    it('기기에 저장한 진행도는 개인과 커플별로 구분한다', () => {
        const saved = new Map([['duribun.growth.one.pair','3']])
        vi.stubGlobal('localStorage',{getItem:(k:string)=>saved.get(k),setItem:(k:string,v:string)=>saved.set(k,v)})
        expect(claimGrowth(session('one','pair'),'0',visits(3))).toBeUndefined()
        expect(claimGrowth(session('two','pair'),'0',visits(3))?.[0]).toBe(3)
        expect(claimGrowth(session('one','other'),'0',visits(3))?.[0]).toBe(3)
        expect(saved.size).toBe(3)
    })
    it('저장소 사용이 제한된 경우에도 세션 내에서는 한 번만 표시한다', () => {
        vi.stubGlobal('localStorage',{getItem:()=>{throw Error('blocked')}})
        const user = session('private')
        expect(claimGrowth(user,'0',visits(1))?.[0]).toBe(1)
        expect(claimGrowth(user,'0',visits(1))).toBeUndefined()
    })
})
