import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAuthGateRedirect } from '@/features/auth/routing'
import { detachPush, getPushState, savePushSettings } from './pushClient'

const id = '20000000-1000-4000-8000-000000000000'
const endpoint = 'https://fcm.googleapis.com/fcm/send/mock-device'
function setup(grant: NotificationPermission = 'granted') {
    const permission = {permission: 'default', requestPermission:vi.fn(async () => {
        permission.permission=grant
        return grant
    })}
    const sub = {endpoint,unsubscribe:vi.fn(),toJSON:()=>({endpoint,keys:{p256dh:'mock',auth:'mock'}})}
    let current: typeof sub | null = null
    const subscribe = vi.fn(async () => (current = sub))
    const close = vi.fn()
    const registration = {pushManager:{getSubscription:async()=>current,subscribe},getNotifications:async()=>[{close}]}
    const serviceWorker = {register:vi.fn(),ready: Promise.resolve(registration),getRegistration:async()=>registration}
    vi.stubGlobal('window',{ isSecureContext:true,Notification:permission,PushManager:{} })
    vi.stubGlobal('Notification',permission)
    vi.stubGlobal('navigator',{serviceWorker})
    const actions:string[]=[]
    let state={enabled:false,kinds:[1,2,3],deviceId:null as string|null,unread:[]}
    vi.stubGlobal('fetch',vi.fn(async (_url,options)=>{
        const {action,input}=JSON.parse(options.body)
        actions.push(action)
        if(action==='key') return Response.json({key:'public-key'})
        if(action==='subscribe') {state.deviceId=id;return Response.json({id})}
        if(action==='settings') state={...state,enabled:input.enabled,kinds:input.kinds}
        if(action==='unsubscribe') {state.deviceId=null;current=null}
        return Response.json(state)
    }))
    return {actions,permission,subscribe,sub,close,otherUser:()=>{state.deviceId=null}}
}
afterEach(()=>vi.unstubAllGlobals())
describe('PUSH-01 client',()=>{
    it('keeps candidates in the app when a legacy subscription only requested the removed digest',async()=>{
        setup()
        const unread=[{id:'event',kind:5,target:'place'}]
        vi.stubGlobal('fetch',vi.fn(async()=>Response.json({enabled:true,kinds:[5],deviceId:id,unread})))
        expect(await getPushState()).toMatchObject({enabled:false,kinds:[],unread})
    })
    it('never resubscribes to the removed digest when saving a legacy selection',async()=>{
        setup()
        expect((await savePushSettings(true,[1,2,3,5,6])).kinds).toEqual([1,2,3,6])
        expect(fetch).toHaveBeenCalledWith('/api/push',expect.objectContaining({
            body:JSON.stringify({action:'settings',input:{enabled:true,kinds:[1,2,3,6],endpoint}}),
        }))
    })
    it('does not prompt on page load, and retains only the selected anniversary on reactivation',async()=>{
        const {actions,permission,sub}=setup()
        const initial=await getPushState()
        expect(actions).toEqual(['state'])
        expect(initial.kinds).toEqual([1,2,3])
        expect((await savePushSettings(true,initial.kinds)).subscribed).toBe(true)
        await savePushSettings(true,[6])
        await savePushSettings(false,[6])
        expect(sub.unsubscribe).toHaveBeenCalledOnce()
        const state=await getPushState()
        expect(state.enabled).toBe(false)
        expect((await savePushSettings(true,state.kinds)).kinds).toEqual([6])
        expect(permission.requestPermission).toHaveBeenCalledOnce()
    })
    it('does not register a denied device',async()=>{
        const {actions,subscribe}=setup('denied')
        const state=await savePushSettings(true,[1,2,3])
        expect(state.permission).toBe('denied')
        expect(state.enabled).toBe(false)
        expect(actions).not.toContain('subscribe')
        expect(subscribe).not.toHaveBeenCalled()
    })
    it('detaches the prior account instead of silently replacing it',async()=>{
        const {sub,otherUser,close,subscribe}=setup()
        await savePushSettings(true,[3])
        otherUser()
        expect((await getPushState()).subscribed).toBe(false)
        expect(sub.unsubscribe).toHaveBeenCalledOnce()
        expect(close).toHaveBeenCalledOnce()
        expect(subscribe).toHaveBeenCalledOnce()
        await savePushSettings(true,[1])
        await detachPush()
        expect(sub.unsubscribe).toHaveBeenCalledTimes(2)
    })
    it('retains the opaque delivery across the login gate',()=>{
        const next='/app/places?push='+id
        expect(getAuthGateRedirect({pathname:'/app/places',search:'?push='+id,isAuthenticated:false}))
            .toBe('/login?next='+encodeURIComponent(next))
        expect(getAuthGateRedirect({pathname:'/login',next,isAuthenticated:true}))
            .toBe('/profile/setup?next='+encodeURIComponent(next))
    })
})
