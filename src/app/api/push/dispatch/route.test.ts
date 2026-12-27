import {afterEach, describe, expect, it, vi} from 'vitest'

const {rpc, sendNotification} = vi.hoisted(() => ({rpc: vi.fn(), sendNotification: vi.fn()}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabaseClient: () => ({rpc}) }))
vi.mock('web-push', () => ({
    default: {sendNotification, WebPushError: class WebPushError extends Error {}},
}))

import webPush from 'web-push'
import { POST } from './route'

const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'
const req = () => new Request('https://duribun.vercel.app/api/push/dispatch', {
    method:'POST', headers:{ Authorization:'Bearer '+id },
})
const endpoint = 'https://fcm.googleapis.com/fcm/send/mock'
const device = {id:'device',subscription:{endpoint}}
const job = {id,kind:7,recipient:'private',devices:[device]}
const start = (jobs:unknown[]) => {
    vi.stubEnv('PUSH_VAPID_PRIVATE_KEY','mock-private-key')
    vi.stubEnv('PUSH_VAPID_PUBLIC_KEY','mock-public-key')
    rpc.mockResolvedValueOnce({data:true}).mockResolvedValueOnce({data:jobs}).mockResolvedValue({data:true})
}
afterEach(()=>{vi.resetAllMocks();vi.unstubAllEnvs()})
describe('single-use push dispatch',()=>{
    it('never claims jobs from a rejected ticket',async()=>{
        rpc.mockResolvedValueOnce({data:false})
        expect((await POST(req())).status).toBe(403)
        expect(rpc).toHaveBeenCalledTimes(1)
        expect(sendNotification).not.toHaveBeenCalled()
    })
    it('reports one delivery for two devices, prunes expired endpoints and sends no private data',async()=>{
        const expired = {...device,id:'expired'}
        start([{...job,devices:[device,expired]}])
        sendNotification.mockResolvedValueOnce({}).mockRejectedValueOnce(
            Object.assign(new webPush.WebPushError('gone',410,{},'',endpoint),{statusCode:410}))
        expect((await POST(req())).status).toBe(204)
        expect(JSON.parse(sendNotification.mock.calls[0][1])).toEqual({id,device:'device'})
        expect(rpc).toHaveBeenLastCalledWith('push_finish',{p_id:id,p_sent:true,p_expired:['expired']})
    })
    it('rejects 04, arbitrary endpoints and failed deliveries without counting a send',async()=>{
        start([{...job,kind:4},{...job,devices:[{id:'invalid',subscription:{endpoint:'https://example.org'}}]},job])
        sendNotification.mockRejectedValueOnce(new Error('not delivered'))
        expect((await POST(req())).status).toBe(204)
        expect(sendNotification).toHaveBeenCalledTimes(1)
        expect(rpc.mock.calls.slice(2).every(call=>call[1].p_sent===false)).toBe(true)
    })
})
