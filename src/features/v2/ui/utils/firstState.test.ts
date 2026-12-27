import { expect,it,vi } from 'vitest'
import { firstState } from './firstState'

const user = {id:'user',email:'',displayName:'',avatarUrl:null}
const active = {ok:true,status:'active' as const,self:user,coupleId:'pair'}
const result = {snapshot:{ok:true,items:[]},priority:[]}
const visits = {userId:user.id,coupleId:'pair',...result}

it('consumes streamed React thenables even when .then returns nothing',async()=>{
    function flight<T>(value:T):Promise<T> {
        return Object.create(Promise.prototype,{then:{value(resolve:(value:T)=>void){
            queueMicrotask(()=>resolve(value))
        }}})
    }
    const request=vi.fn()
    const first=firstState(request,flight(active),flight(visits))
    expect(await first.run('state')).toEqual(active)
    expect(await first.takeVisits('user','pair')).toEqual(result)
    expect(request).not.toHaveBeenCalled()
})

it('binds the one-time list to the active document, user and couple',async()=>{
    const request=vi.fn().mockResolvedValue(active)
    const state=Promise.resolve(active)
    const first=firstState(request,state,Promise.resolve(visits))
    expect(await first.takeVisits('user','pair')).toBeNull()
    await first.run('state')
    expect(await first.takeVisits('user','pair')).toEqual(result)
    expect(await first.takeVisits('user','pair')).toBeNull()
    const remount=firstState(request,state,Promise.resolve(visits))
    await remount.run('state')
    expect(await remount.takeVisits('user','pair')).toBeNull()
    for (const [uid,pair] of [['someone','pair'],['user','other']]) {
        const start=firstState(request,Promise.resolve(active),Promise.resolve(visits))
        await start.run('state')
        expect(await start.takeVisits(uid,pair)).toBeNull()
    }
})
it('discards in-flight document data on a page hide or newer state read',async()=>{
    for (const hide of [true,false]) {
        const start=firstState(vi.fn().mockResolvedValue(active),Promise.resolve(active),Promise.resolve(visits))
        await start.run('state')
        const pending=start.takeVisits('user','pair')
        if (hide) start.discard()
        else await start.run('state')
        expect(await pending).toBeNull()
    }
})
