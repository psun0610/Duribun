import { afterEach, describe, expect, it, vi } from 'vitest'

import { androidInstallation, androidPermission, androidPushMarker } from '@/lib/androidPush'
import { AndroidPushUnavailable, detachPush, getPushState, savePushSettings } from './pushClient'

const id = '50000000-1000-4000-8000-000000000000'
const nonce = '60000000-1000-4000-8000-000000000000'
const endpoint = 'https://fcm.googleapis.com/fcm/send/mock-device'
const installation = 'a'.repeat(64)
const origin = 'https://duribun.vercel.app'
const setup = (web = false, native = false) => {
    const store = new Map<string,string>()
    vi.stubGlobal('sessionStorage', {
        setItem:(key:string, value:string) => store.set(key,value),
        getItem:(key:string) => store.get(key),
    })
    const assign = vi.fn()
    const permission = {permission:'granted', requestPermission:vi.fn()}
    const page = Object.assign(new EventTarget(), {
        location:{assign}, Notification: permission, PushManager:{}, isSecureContext:true,
    })
    vi.stubGlobal('window', page)
    const doc = Object.assign(new EventTarget(), {hidden:false})
    vi.stubGlobal('document', doc)
    vi.stubGlobal('crypto', {randomUUID:() => nonce})
    vi.stubGlobal('Notification', permission)
    const sub = {endpoint, unsubscribe:vi.fn(async()=>{ web = false })}
    const subscribe = vi.fn()
    const registration = {
        pushManager:{getSubscription:async()=>web ? sub : null, subscribe}, getNotifications:async()=>[],
    }
    vi.stubGlobal('navigator',{serviceWorker:{getRegistration:async()=>registration}})
    const replaceState = vi.fn()
    const enter = (suffix = '', url = origin) => {
        const location = {origin:url, pathname:'/app/places', search:'?push='+id, hash:'#duribun-android='+installation+suffix}
        new Function('window','top','history','location','sessionStorage',androidPushMarker)(
            page, page, {state:1,replaceState}, location, sessionStorage)
    }
    const requests:{action:string; input:Record<string,unknown>}[] = []
    const config = {pending:0, enabled:web||native, available:true, userId:id}
    vi.stubGlobal('fetch',vi.fn(async (_url,options)=>{
        const {action,input}=JSON.parse(options.body)
        requests.push({action,input})
        if (action==='nativeSubscribe') {
            if (config.pending-- > 0) return Response.json({pending:true})
            native=true
            config.enabled=true
        }
        if (action==='nativeSettings') config.enabled=input.enabled
        if (action==='nativeDetach') native=false
        return Response.json({enabled:config.enabled, available:config.available, userId:config.userId, native, deviceId:web||native?id:null,kinds:input.kinds??[1,6],unread:[]})
    }))
    return {assign,enter,replaceState,permission,doc,requests,sub,subscribe,config}
}

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

describe('PUSH-02 installed app handoff', () => {
    it('removes only a trusted marker while preserving notification navigation', () => {
        const {enter,replaceState} = setup()
        enter('', 'https://other.example')
        enter('&permission=other')
        expect(androidInstallation()).toBeUndefined()
        enter('&permission=blocked')
        expect(androidInstallation()).toBe(installation)
        expect(androidPermission()).toBe('denied')
        expect(replaceState).toHaveBeenCalledExactlyOnceWith(1,'','/app/places?push='+id)
    })

    it('starts only on a tap and keeps the old endpoint until successful native binding', async () => {
        vi.useFakeTimers()
        const {enter,assign,permission,requests,sub,config} = setup(true)
        config.pending=1
        enter()
        const old = await getPushState()
        expect(old.subscribed).toBe(true)
        expect(assign).not.toHaveBeenCalled()
        const changed = savePushSettings(true,old.kinds,old,true)
        expect(assign).toHaveBeenCalledExactlyOnceWith('intent://enable/'+nonce+
            '#Intent;scheme=duribun-push;package=app.duribun.preview;end')
        await vi.advanceTimersByTimeAsync(850)
        expect(sub.unsubscribe).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(850)
        expect((await changed).android?.bound).toBe(true)
        expect(sub.unsubscribe).toHaveBeenCalledOnce()
        expect(permission.requestPermission).not.toHaveBeenCalled()
        expect(requests[1]).toEqual({action:'nativeSubscribe',input:{installation,nonce,endpoint,kinds:[1,6],userId:id}})
    })

    it('awaits OS permission in the foreground and leaves browser alerts intact on refusal', async () => {
        vi.useFakeTimers()
        const {enter,sub,config,doc} = setup(true)
        config.pending=999
        enter()
        const old = await getPushState()
        const result = expect(savePushSettings(true,old.kinds,old,true)).rejects.toBeInstanceOf(AndroidPushUnavailable)
        doc.hidden=true
        await vi.advanceTimersByTimeAsync(20000)
        doc.hidden=false
        doc.dispatchEvent(new Event('visibilitychange'))
        await vi.advanceTimersByTimeAsync(6100)
        await result
        expect(sub.unsubscribe).not.toHaveBeenCalled()
        expect((await getPushState()).subscribed).toBe(true)
    })

    it('cancels pending consent on account switch before a late result', async () => {
        vi.useFakeTimers()
        const {enter,requests} = setup()
        enter()
        const state = await getPushState()
        const controller = new AbortController()
        const result = expect(savePushSettings(true,[1],state,false,controller.signal)).rejects.toBeInstanceOf(AndroidPushUnavailable)
        await vi.advanceTimersByTimeAsync(100)
        controller.abort()
        await vi.advanceTimersByTimeAsync(800)
        await result
        expect(requests.map(v=>v.action)).toEqual(['state'])
    })

    it('does not duplicate an existing native subscription in a browser tab and detaches on logout', async () => {
        const {requests,assign,subscribe} = setup(false,true)
        const state = await getPushState()
        expect(state.android).toMatchObject({bound:true,canPair:false})
        const disabled = await savePushSettings(false,[6],state)
        expect(disabled.enabled).toBe(false)
        expect((await savePushSettings(true,disabled.kinds,disabled)).kinds).toEqual([6])
        expect(assign).not.toHaveBeenCalled()
        expect(subscribe).not.toHaveBeenCalled()
        await detachPush()
        expect(requests.map(v=>v.action)).toEqual(['state','nativeSettings','nativeSettings','nativeDetach'])
    })

    it('uses the existing browser when server credentials are absent', async () => {
        const {enter,config} = setup(true)
        config.available=false
        enter()
        const state = await getPushState()
        expect(state.android).toBeUndefined()
        expect(state.subscribed).toBe(true)
    })

    it('offers permission recovery even if the browser permission is denied', async () => {
        vi.useFakeTimers()
        const {enter,permission,assign} = setup(false,true)
        permission.permission='denied'
        enter('&permission=blocked')
        const state = await getPushState()
        expect(state.subscribed).toBe(false)
        const result = savePushSettings(true,state.kinds,state)
        expect(assign).toHaveBeenCalledOnce()
        await vi.advanceTimersByTimeAsync(1000)
        expect((await result).subscribed).toBe(true)
        expect(permission.requestPermission).not.toHaveBeenCalled()
    })
})
