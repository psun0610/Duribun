import { describe,expect,it,vi } from 'vitest'
import {createBrowserSupabaseClient} from '@/lib/supabase/browser'
import { elect,roomChannel } from './roomChannel'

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

describe('reloading a partner while closing a frame',()=>{
    const newer={...left,entered:200,device:'44000000-4411-4111-8111-111111111111'}
    it('requires an opposite seat in the same room before changing a target',()=>{
        expect(elect([right,left,newer],right,newer.device).peer).toBe(newer.device)
        expect(elect([right,left,{...newer,scene:1}],right,newer.device).peer).toBe(left.device)
        expect(elect([right,left,{...newer,seat:1}],right,newer.device).peer).toBe(left.device)
    })
    it.each([false,true])('only repeats a pending invite, once, cancelled=%s',async cancelled=>{
        let roster=[left]
        let presence=()=>{}
        let message: (event:unknown)=>void=()=>{}
        const sent:{kind:string;to:string;body?:{type:string}}[]=[]
        const channel={
            presenceState:()=>({roster}),
            on:(type:string,_:unknown,fn:()=>void)=>{
                if(type==='presence')presence=fn
                else message=fn
                return channel
            },
            subscribe:(fn:(s:string)=>void)=>fn('SUBSCRIBED'),
            track:async(device:typeof left)=>{roster=[device,...roster];presence();return 'ok'},
            send:async({payload}:{payload:typeof sent[number]})=>{sent.push(payload)},
        }
        vi.mocked(createBrowserSupabaseClient).mockReturnValue({
            auth:{getSession:async()=>({data:{session:{user:{id:'me'}}}})},
            realtime:{setAuth:async()=>{}},channel:()=>channel,removeChannel:async()=>'ok'
        } as unknown as ReturnType<typeof createBrowserSupabaseClient>)
        const cb={stale:vi.fn(),link:vi.fn(),frame:vi.fn(),command:vi.fn(),sync:vi.fn()}
        const ch=roomChannel('room','me',1,cb)
        try {
            ch.scene(0)
            await vi.waitFor(()=>expect(sent[0]?.to).toBe(left.device))
            const say=(seq:number)=>message({payload:{kind:'sync',from:newer.device,to:roster[0].device,scene:0,seq}})
            say(1)
            ch.command({type:'invite'})
            if(cancelled)ch.command({type:'cancel'})
            expect(sent.some(p=>p.to===newer.device)).toBe(false)
            roster.push(newer)
            presence();presence();say(2)
            expect(cb.link).toHaveBeenLastCalledWith({host:false,duplicate:false,peer:newer.device})
            expect(sent.filter(p=>p.to===newer.device&&p.kind==='command').map(p=>p.body?.type))
                .toEqual(cancelled?[]:['invite'])
        } finally {ch.close()}
    })
})
