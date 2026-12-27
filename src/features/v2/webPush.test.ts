import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { approvedEndpoint, pushMessage } from './webPush'

const id = '11111111-2222-4333-8444-555555555555'
const device = 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb'
const endpoint = 'https://fcm.googleapis.com/fcm/send/demo'
function worker(permission = 'granted', registered = true) {
    const handlers = new Map()
    const showNotification = vi.fn()
    const openWindow = vi.fn()
    const fetch = vi.fn().mockResolvedValue({ok:true,json:async () => ({message:'상대가 후기를 남겼어요.'})})
    const self = {
        addEventListener: (name:string, cb:unknown) => handlers.set(name,cb),
        clients:{openWindow},
        registration:{showNotification,pushManager:{getSubscription:async () => registered ? {endpoint} : null}},
    }
    runInNewContext(readFileSync('public/push-sw.js','utf8'),{self, Notification:{permission},fetch})
    const fire = async (event:string, value:object) => {
        let result:Promise<unknown>|undefined
        handlers.get(event)({waitUntil:(p:Promise<unknown>)=>{result=p}, ...value})
        await result
    }
    return {showNotification,openWindow,fetch,
        push:()=>fire('push',{data:{json:()=>({id,device})}}),
        click:(target:string)=>fire('notificationclick',{notification:{data:{id:target},close:vi.fn()}})}
}

describe('PUSH-01 delivery',()=>{
    it('only contacts recognized push services',()=>{
        expect(approvedEndpoint(endpoint)).toBe(true)
        for(const invalid of ['http://fcm.googleapis.com/fcm/send/a','https://fcm.googleapis.com.evil.test/fcm/send/a',
            'https://fcm.googleapis.com@127.0.0.1/fcm/send/a','https://fcm.googleapis.com:444/fcm/send/a',
            'https://example.org/','file:///etc','https://fcm.googleapis.com/settings']) {
            expect(approvedEndpoint(invalid)).toBe(false)
        }
    })
    it('does not expose record details on the lock screen',()=>{
        const payload={kind:7,count:3,anniversary:0,place:'secret',author:'secret',text:'secret'}
        expect(pushMessage(payload)).toBe('두리번에서 연결 상태를 확인해 주세요.')
        expect(pushMessage({...payload,kind:6})).toContain('100일')
        expect(pushMessage({...payload,kind:5})).toContain('3곳')
        expect(pushMessage({...payload,kind:4})).toBeUndefined()
        for(const kind of [1,2,3,5,6,7]) expect(pushMessage({...payload,kind})).not.toContain('secret')
    })
    it('checks the current subscription and uses an opaque destination',async()=>{
        const sw=worker()
        await sw.push()
        expect(JSON.parse(sw.fetch.mock.calls[0][1].body)).toEqual({action:'display',input:{id,device,endpoint}})
        expect(sw.showNotification).toHaveBeenCalledWith('두리번',expect.objectContaining({
            tag:'duribun-'+id,renotify:false,data:{id},
        }))
        await sw.click('https://example.org')
        expect(sw.openWindow).not.toHaveBeenCalled()
        await sw.click(id)
        expect(sw.openWindow).toHaveBeenCalledWith('/app/places?push='+id)
    })
    it('suppresses missing, denied, expired and reassigned devices',async()=>{
        for(const sw of [worker('denied'),worker('granted',false)]) {
            await sw.push()
            expect(sw.fetch).not.toHaveBeenCalled()
            expect(sw.showNotification).not.toHaveBeenCalled()
        }
        const sw=worker()
        sw.fetch.mockResolvedValueOnce({ok:false}).mockResolvedValueOnce({ok:true,json:async()=>({})})
        await sw.push()
        await sw.push()
        expect(sw.showNotification).not.toHaveBeenCalled()
    })
})
