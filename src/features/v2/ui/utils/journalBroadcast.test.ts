import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import { subscribeJournal } from './journalBroadcast'

vi.mock('@/lib/supabase/browser', () => ({createBrowserSupabaseClient:vi.fn()}))

const couple = 'cc50fada-046d-4c39-9d73-0193605d1b4f'
const id = 'ae182a7b-959e-4521-b3f6-6302077832b7'
const session = {access_token:'test', user:{id:'first'}}
const subscriptions: (() => void)[] = []
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

const mockChannel = () => ({
    on:vi.fn<(type:string, filter:object, fn:(input:{payload:unknown})=>void)=>unknown>().mockReturnThis(),
    subscribe:vi.fn<(fn:(status:string)=>void)=>void>(),
    status(status:string) { this.subscribe.mock.calls[0][0](status) },
    message(input:{payload:unknown}) { this.on.mock.calls[0][2](input) },
    applied(payload:unknown) { this.on.mock.calls[1][2]({payload}) },
    teardown:vi.fn(),
})

const setup = () => {
    const connections:ReturnType<typeof mockChannel>[] = []
    const unsubscribe = vi.fn()
    const authListener = {data:{subscription:{unsubscribe}}}
    const client = {
        channel:vi.fn(() => {
            const channel = mockChannel()
            connections.push(channel)
            return channel
        }),
        removeChannel:vi.fn().mockResolvedValue('ok'),
        auth:{
            getSession:vi.fn().mockResolvedValue({data:{session}}),
            onAuthStateChange:vi.fn<(fn:(event:string, s:typeof session|null)=>void)=>typeof authListener>()
                .mockReturnValue(authListener),
        },
        realtime:{setAuth:vi.fn().mockResolvedValue(undefined)},
    }
    vi.mocked(createBrowserSupabaseClient).mockReturnValue(client as unknown as ReturnType<typeof createBrowserSupabaseClient>)
    const event = vi.fn()
    const status = vi.fn()
    const start = (topic=couple) => {
        const stop = subscribeJournal(topic, event, status)
        subscriptions.push(stop)
        return stop
    }
    return {client, event, status, start, unsubscribe, connections}
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(async () => {
    subscriptions.splice(0).forEach(stop => stop())
    await tick()
    expect(vi.getTimerCount()).toBe(0)
    vi.useRealTimers()
    vi.clearAllMocks()
})

it('authenticates before subscribing privately and delivers only validated change hints', async () => {
    const {client, start, connections, event, status} = setup()
    start()
    await tick()
    expect(client.realtime.setAuth).toHaveBeenCalledBefore(client.channel)
    expect(client.channel).toHaveBeenCalledWith('journal:'+couple,{config:{private:true}})
    const [stream] = connections
    expect(stream.on).toHaveBeenCalledWith('broadcast',{event:'changed'},expect.any(Function))
    stream.status('SUBSCRIBED')
    stream.status('SUBSCRIBED')
    expect(status.mock.calls).toEqual([[true],[true]])
    for (const payload of [null, 1, {}, {kind:'delete'}, {kind:'reviews',id:'not-uuid'}]) stream.message({payload})
    stream.message({payload:{kind:'state',id:null}})
    for (const kind of ['reviews','picks','places']) stream.message({payload:{kind,id,comment:'private'}})
    expect(event.mock.calls).toEqual([[{kind:'state'}],[{kind:'reviews',id}],[{kind:'picks',id}],[{kind:'places',id}]])
})

it('accepts positive integer revisions only and never trusts an ACK on the changed event',async()=>{
    const {start,connections,event}=setup()
    start()
    await tick()
    const [stream]=connections
    expect(stream.on).toHaveBeenCalledWith('broadcast',{event:'applied'},expect.any(Function))
    for (const revision of [undefined,null,'1',0,-1,0.1,Infinity,NaN,Number.MAX_SAFE_INTEGER+1]) {
        stream.message({payload:{kind:'state',revision}})
        stream.applied({revision})
    }
    stream.message({payload:{kind:'applied',revision:1}})
    stream.applied(null)
    stream.message({payload:{kind:'state',revision:3,privateData:true}})
    stream.applied({revision:3,privateData:true})
    expect(event.mock.calls).toEqual([[{kind:'state',revision:3}],[{kind:'applied',revision:3}]])
})

it('forwards only validated delivery identifiers and separates change and ACK payloads',async()=>{
    const {start,connections,event}=setup()
    start()
    await tick()
    const [stream]=connections
    const delivery='fa03'.repeat(16)
    for (const value of [null,undefined,4,'',delivery.slice(1),delivery+'0',delivery.toUpperCase(),'z'.repeat(64)]) {
        stream.message({payload:{kind:'state',delivery:value}})
        stream.applied({delivery:value})
    }
    stream.message({payload:{kind:'state',revision:2,delivery}})
    stream.applied({revision:2,delivery})
    stream.message({payload:{kind:'reviews',delivery,id:'bad'}})
    stream.message({payload:{kind:'applied',delivery}})
    expect(event).not.toHaveBeenCalled()
    stream.message({payload:{kind:'state',delivery,profile:'private'}})
    for (const kind of ['places','picks','reviews']) {
        stream.message({payload:{kind,delivery,id:id.toUpperCase(),comment:'private'}})
    }
    stream.applied({delivery,id,comment:'private'})
    expect(event.mock.calls).toEqual([
        [{kind:'state',delivery}],[{kind:'places',delivery,id}],
        [{kind:'picks',delivery,id}],[{kind:'reviews',delivery,id}],[{kind:'applied',delivery}],
    ])
})

it.each(['CHANNEL_ERROR','TIMED_OUT','CLOSED'])('reconnects after %s and ignores callbacks from retired channels',async reason=>{
    const {client, start, connections, event, status, unsubscribe} = setup()
    const stop = start()
    await tick()
    connections[0].status(reason)
    connections[0].status('CLOSED')
    connections[0].message({payload:{kind:'state'}})
    connections[0].applied({revision:1})
    expect(event).not.toHaveBeenCalled()
    expect(status.mock.calls).toEqual([[false]])
    expect(client.removeChannel).toHaveBeenCalledWith(connections[0])
    await tick(1000)
    expect(connections).toHaveLength(2)
    connections[1].status('SUBSCRIBED')
    expect(status).toHaveBeenLastCalledWith(true)
    connections[1].status(reason)
    stop()
    stop()
    await tick(60_000)
    expect(client.removeChannel).toHaveBeenCalledTimes(2)
    expect(unsubscribe).toHaveBeenCalledTimes(1)
    expect(connections).toHaveLength(2)
})

it('waits for the old channel to close when remounting the same topic',async()=>{
    const {client, start, connections} = setup()
    let finish!: () => void
    client.removeChannel.mockReturnValueOnce(new Promise(resolve => { finish = () => resolve('ok') }))
    const stop = start()
    await tick()
    stop()
    start()
    await tick()
    expect(connections).toHaveLength(1)
    finish()
    await tick()
    expect(connections).toHaveLength(2)
})

it('backs off without a session and drops a pending authentication after cleanup',async()=>{
    const {client, start, status} = setup()
    client.auth.getSession.mockResolvedValueOnce({data:{session:null}})
    client.realtime.setAuth.mockRejectedValueOnce(new Error('network'))
    const stop = start()
    await tick(2999)
    expect(status.mock.calls).toEqual([[false],[false]])
    expect(client.channel).not.toHaveBeenCalled()
    let finish!: () => void
    client.realtime.setAuth.mockReturnValueOnce(new Promise<void>(resolve => {finish=resolve}))
    await tick(1)
    stop()
    finish()
    await tick()
    expect(client.channel).not.toHaveBeenCalled()
})

it('does not reuse a couple subscription after sign out or an account change',async()=>{
    const {client, start, connections, status, event} = setup()
    for (const auth of ['SIGNED_OUT','SIGNED_IN']) {
        start()
        await tick()
        const callback = client.auth.onAuthStateChange.mock.calls.at(-1)![0]
        callback('TOKEN_REFRESHED',session)
        callback(auth,auth==='SIGNED_OUT'?null:{...session,user:{id:'other'}})
        connections.at(-1)!.message({payload:{kind:'places'}})
        await tick(60_000)
    }
    expect(status.mock.calls).toEqual([[false],[false]])
    expect(client.removeChannel).toHaveBeenCalledTimes(2)
    expect(event).not.toHaveBeenCalled()
})

it('rejects unexpected topic names',()=>{
    const {start,client,status} = setup()
    start('private:other')
    expect(status).toHaveBeenCalledWith(false)
    expect(client.channel).not.toHaveBeenCalled()
})
