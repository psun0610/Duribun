import { generateKeyPairSync } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fcmReady, sendNativePush } from './fcmServer'

const id = '02cd6230-e54e-461a-9d4e-2007ace3a37a'
const device = '1eae7c05-1d22-400b-8075-ad14bade8aa5'
const token = 'sample-device-token-123456'
const mockKey = generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'}).toString()
const setup = (project:string) => {
    vi.stubEnv('PUSH_FCM_PROJECT_ID',project)
    vi.stubEnv('PUSH_FCM_CLIENT_EMAIL','push@'+project+'.iam.gserviceaccount.com')
    vi.stubEnv('PUSH_FCM_PRIVATE_KEY',mockKey)
    const post = vi.fn()
    vi.stubGlobal('fetch',post)
    return post
}
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()})
describe('FCM HTTP v1 without real credentials or device calls',()=>{
    it('requires configured credentials and a valid job',async()=>{
        const post=setup('sample-one')
        expect(fcmReady()).toBe(true)
        expect(await sendNativePush(token,id,device,4)).toBe('failed')
        expect(await sendNativePush(token,id,device,5)).toBe('failed')
        expect(await sendNativePush(token,id,'wrong',3)).toBe('failed')
        vi.stubEnv('PUSH_FCM_PRIVATE_KEY','')
        expect(fcmReady()).toBe(false)
        expect(await sendNativePush(token,id,device,3)).toBe('failed')
        expect(post).not.toHaveBeenCalled()
    })
    it('exchanges one OAuth grant and sends only opaque high priority data, even in background',async()=>{
        const post=setup('sample-two')
        post.mockResolvedValueOnce(Response.json({access_token:'example',expires_in:3600}))
            .mockImplementation(async()=>Response.json({name:'projects/sample-two/messages/mock'}))
        expect(await Promise.all([7,3].map(kind=>sendNativePush(token,id,device,kind)))).toEqual(['sent','sent'])
        expect(post).toHaveBeenCalledTimes(3)
        expect(post.mock.calls[0][0]).toBe('https://oauth2.googleapis.com/token')
        const payload = JSON.parse(Buffer.from(post.mock.calls[0][1].body.get('assertion').split('.')[1],'base64url').toString())
        expect(payload.scope).toBe('https://www.googleapis.com/auth/firebase.messaging')
        const ttl = post.mock.calls.slice(1).map(([url,options])=>{
            expect(url).toBe('https://fcm.googleapis.com/v1/projects/sample-two/messages:send')
            expect(options.headers.Authorization).toBe('Bearer example')
            const {message}=JSON.parse(options.body)
            expect(message).toEqual({token,data:{id,device},android:{
                priority:'HIGH',restricted_package_name:'app.duribun.preview',ttl:expect.any(String),
            }})
            return message.android.ttl
        })
        expect(ttl.sort()).toEqual(['300s','3600s'])
    })
    it('only expires a token explicitly reported UNREGISTERED',async()=>{
        const post=setup('sample-three')
        post.mockResolvedValueOnce(Response.json({access_token:'sample',expires_in:3600}))
            .mockResolvedValueOnce(Response.json({error:{}},{status:404}))
            .mockResolvedValueOnce(Response.json({error:{details:[{
                '@type':'type.googleapis.com/google.firebase.fcm.v1.FcmError',errorCode:'UNREGISTERED',
            }]}},{status:404})).mockRejectedValueOnce(new Error('offline'))
        expect(await sendNativePush(token,id,device,1)).toBe('failed')
        expect(await sendNativePush(token,id,device,1)).toBe('expired')
        expect(await sendNativePush(token,id,device,1)).toBe('failed')
    })
})
