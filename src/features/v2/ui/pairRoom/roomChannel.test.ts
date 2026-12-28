import { describe,expect,it,vi } from 'vitest'
import { elect } from './roomChannel'

vi.mock('@/lib/supabase/browser',()=>({createBrowserSupabaseClient:vi.fn()}))
const left={device:'11300000-1111-4111-8111-111111111111',seat:0,scene:0,entered:125,stableSeat:true}
const right={...left,device:'22300000-2222-4222-8222-222222222222',seat:1,entered:120}

describe('room return after opening the diary',()=>{
    it.each([0,1])('keeps one simulation even if both screens think the other arrived first in scene %i',scene=>{
        const a={...left,scene}
        const b={...right,scene}
        const first=elect([a,{...b,entered:100}],a)
        const second=elect([b,{...a,entered:91}],b)
        expect(first).toEqual({host:true,peer:b.device,duplicate:false})
        expect(second).toEqual({host:false,peer:a.device,duplicate:false})
    })
    it('allows only one active device per person and does not connect across scenes',()=>{
        const duplicate={...left,entered:180,device:'33300000-3333-4333-8333-333333333333'}
        expect(elect([left,right,duplicate],duplicate).peer).toBe('')
        expect(elect([right,{...left,scene:1}],right)).toEqual({host:true,peer:'',duplicate:false})
    })
    it('matches the previous protocol until the other person refreshes',()=>{
        const old={...right,stableSeat:undefined}
        expect(elect([old,left],left).host).toBe(false)
        expect(elect([old,left],old).host).toBe(true)
    })
})
