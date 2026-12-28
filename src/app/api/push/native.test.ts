import {beforeEach,describe,expect,it,vi} from 'vitest'
import {POST} from './route'
import {POST as android} from './android/route'
import {digest} from './native'

const mock = vi.hoisted(()=>({
    user:vi.fn(),api:vi.fn(),admin:vi.fn(),ready:vi.fn(),get:vi.fn(),set:vi.fn(),claims:vi.fn(),
}))
vi.mock('next/headers',()=>({cookies:async()=>mock}))
vi.mock('@/features/v2/fcmServer',()=>({fcmReady:mock.ready}))
vi.mock('@/lib/supabase/admin',()=>({createAdminSupabaseClient:()=>({rpc:mock.admin})}))
vi.mock('@/lib/supabase/server',()=>({
    createServerSupabaseClient:async()=>({rpc:mock.api,auth:{getClaims:mock.claims}}),
    getServerUserId:mock.user,
}))

const origin='https://duribun.vercel.app'
const userId=crypto.randomUUID()
const nonce=crypto.randomUUID()
const session=crypto.randomUUID()
const deviceId=crypto.randomUUID()
const secret='e'.repeat(64)
const installation=digest(secret)
const token='mock:'+ 'f'.repeat(28)
const state={enabled:true,kinds:[1,2,3],deviceId:null,unread:[]}
const pairing={userId,installation,nonce,kinds:state.kinds}
const web=(action:string,input:object={})=>POST(new Request(origin+'/api/push',{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,input}),
}))
const device=(action:string,data:object={},headers:Record<string,string>={})=>
    android(new Request(origin+'/api/push/android',{
        method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({action,secret,...data}),
    }))

beforeEach(()=>{
    vi.resetAllMocks()
    mock.user.mockResolvedValue(userId)
    mock.ready.mockReturnValue(true)
    mock.claims.mockResolvedValue({data:{claims:{session_id:session}}})
    mock.admin.mockResolvedValue({data:{deviceId}})
    mock.api.mockResolvedValue({data:state})
})

describe('authenticated browser binding',()=>{
    it('keeps ordinary browser settings and rejects unauthenticated enrollment',async()=>{
        expect(await (await web('state')).json()).toEqual(state)
        mock.user.mockResolvedValue(null)
        expect((await web('nativeSubscribe',pairing)).status).toBe(401)
        expect(mock.admin).not.toHaveBeenCalled()
    })
    it('preallocates an HttpOnly binding and checks user, nonce and settings',async()=>{
        expect(await (await web('state',{installation})).json()).toMatchObject({native:false,available:true,userId})
        const [name,cookie,options]=mock.set.mock.calls[0]
        expect(name).toMatch(/^__Host-/)
        expect(options).toMatchObject({secure:true,httpOnly:true,path:'/'})
        mock.get.mockReturnValue({value:cookie})
        for (const invalid of [{nonce:'x'},{userId:crypto.randomUUID()},{kinds:[4]},{kinds:[5]},{kinds:[1,1]},{endpoint:'file:///private'}]) {
            expect((await web('nativeSubscribe',{...pairing,...invalid})).status).toBe(400)
        }
        expect(mock.admin).not.toHaveBeenCalled()
        mock.admin.mockResolvedValueOnce({data:{pending:true}})
        expect(await (await web('nativeSubscribe',pairing)).json()).toEqual({pending:true})
        const data=await (await web('nativeSubscribe',pairing)).json()
        expect(data).toEqual({...state,native:true,available:true,deviceId,userId})
        expect(mock.admin).toHaveBeenLastCalledWith('push_native',{p_action:'nativeSubscribe',
            p_input:{...pairing,binding:digest(cookie),session}})
        expect((await web('subscribe',{endpoint:'https://fcm.googleapis.com/wp/example'})).status).toBe(409)
        expect(await (await web('state')).json()).toMatchObject({native:true,deviceId})
    })
    it('requires a binding to change settings and detaches without a valid auth session',async()=>{
        expect((await web('nativeSettings',{userId,enabled:true,kinds:[1]})).status).toBe(409)
        mock.get.mockReturnValue({value:secret})
        mock.user.mockResolvedValue(null)
        expect((await web('nativeDetach')).status).toBe(200)
        expect(mock.admin).toHaveBeenCalledWith('push_native',{p_action:'nativeDetach',p_input:{binding:digest(secret)}})
        expect(mock.set).toHaveBeenCalledWith('__Host-duribun-push','',expect.objectContaining({maxAge:0}))
    })
})

describe('native requests',()=>{
    it('requires configuration and native JSON without browser cookies',async()=>{
        mock.ready.mockReturnValue(false)
        expect((await device('prepare',{token,nonce})).status).toBe(503)
        expect((await web('nativeSubscribe',pairing)).status).toBe(503)
        mock.ready.mockReturnValue(true)
        for (const data of [{token},{nonce},{nonce,token,secret:'invalid'}])
            expect((await device('prepare',data)).status).toBe(400)
        expect((await device('prepare',{token,nonce},{origin})).status).toBe(400)
        expect((await device('refresh',{token},{cookie:'any=1'})).status).toBe(400)
        expect(mock.admin).not.toHaveBeenCalled()
    })
    it('passes only the installation digest and authorized values to the database',async()=>{
        mock.admin.mockResolvedValue({data:{ok:true}})
        expect(await (await device('prepare',{token,nonce,userId})).json()).toEqual({ok:true})
        expect(mock.admin).toHaveBeenCalledWith('push_native',{p_action:'prepare',p_input:{installation,nonce,token}})
        expect(await (await device('refresh',{token})).json()).toEqual({ok:true})
        expect(mock.admin).toHaveBeenLastCalledWith('push_native',{p_action:'refresh',p_input:{installation,token}})
        mock.admin.mockResolvedValueOnce({data:{kind:7,userId}}).mockResolvedValueOnce({data:{}})
        const display=()=>device('display',{device:deviceId,id:nonce})
        expect(await (await display()).json()).toEqual({message:'두리번에서 연결 상태를 확인해 주세요.'})
        expect(await (await display()).json()).toEqual({})
        mock.admin.mockResolvedValueOnce({data:{kind:6,anniversary:0,anniversaryToday:true}})
        expect(await (await display()).json()).toEqual({title:'기념일 알리기',message:'오늘은 우리의 100일이에요!'})
    })
    it('allows only the midnight anniversary and important changes through quiet hours',async()=>{
        vi.useFakeTimers()
        try {
            vi.setSystemTime(new Date('2026-12-28T00:01:00+09:00'))
            const display=async (kind:number,anniversaryToday:boolean) => {
                mock.api.mockResolvedValueOnce({data:{...state,deviceId,kinds:[1,5,6],unread:[{kind,target:'x'}]}})
                    .mockResolvedValueOnce({data:{kind,anniversary:2,anniversaryToday,targets:['x']}})
                return (await web('display',{id:nonce,device:deviceId,endpoint:'https://fcm.googleapis.com/fcm/send/mock'})).json()
            }
            expect(await display(6,true)).toEqual({title:'기념일 알리기',message:'오늘은 우리의 2주년이에요!'})
            expect(await display(6,false)).toEqual({})
            expect(await display(1,true)).toEqual({})
            vi.setSystemTime(new Date('2026-12-28T19:00:00+09:00'))
            expect(await display(6,false)).toEqual({title:'기념일 알리기',message:'내일은 우리의 2주년이에요.'})
            expect(await display(5,false)).toEqual({})
        } finally {vi.useRealTimers()}
    })
})
