import { fcmReady } from '@/features/v2/fcmServer'
import { pushMessage, type Notice } from '@/features/v2/webPush'
import { digest, hex, nativeRpc, uuid } from '../native'

const reply = (data:unknown,status=200) =>
    Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})

export async function POST(req:Request) {
    if (req.headers.has('origin') || req.headers.has('cookie') ||
        req.headers.get('content-type')?.split(';')[0]!=='application/json' ||
        Number(req.headers.get('content-length'))>6000) return reply({},400)
    if (!fcmReady()) return reply({},503)
    const body = await req.json().catch(()=>null)
    if (!body || !hex(body.secret)) return reply({},400)
    const {action,secret,nonce,token,device,id} = body
    const installation = digest(secret)
    if (action==='display') {
        if (!uuid(id) || !uuid(device)) return reply({},400)
        const notice = await nativeRpc(action,{installation,id,device})
        if (!notice) return reply({},503)
        const message = notice.kind ? pushMessage(notice as Notice) : undefined
        return reply(message ? {message} : {})
    }
    if ((action!=='prepare' && action!=='refresh') ||
        (action==='prepare' && !uuid(nonce)) || typeof token!=='string' ||
        !/^[a-zA-Z0-9_:.-]{20,4096}$/.test(token)) return reply({},400)
    const result = await nativeRpc(action,{installation,token,...(action==='prepare'?{nonce}:{})})
    return result?.ok ? reply({ok:true}) : reply({},503)
}
