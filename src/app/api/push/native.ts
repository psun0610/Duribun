import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'

import { fcmReady } from '@/features/v2/fcmServer'
import { approvedEndpoint } from '@/features/v2/webPush'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import type { createServerSupabaseClient } from '@/lib/supabase/server'
import type { Json } from '@/types/database'

type Client = Awaited<ReturnType<typeof createServerSupabaseClient>>
type Input = Record<string,Json>
const NAME = '__Host-duribun-push'
const options = {httpOnly:true, secure:true, sameSite:'lax' as const, path:'/'}
const reply = (data:unknown, status=200) =>
    Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})

export const uuid = (value:unknown) =>
    typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
export const hex = (value:unknown):value is string =>
    typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
export const digest = (value:string) => createHash('sha256').update(value,'utf8').digest('hex')
export const nativeRpc = async (action:string,input:Input) => {
    const {data,error} = await createAdminSupabaseClient().rpc('push_native',{p_action:action,p_input:input})
    if (error || !data || typeof data!=='object' || Array.isArray(data) || data.error) return null
    return data
}

export const detachNative = async () => {
    const store = await cookies()
    const token = store.get(NAME)?.value
    if (hex(token)) {
        if (!(await nativeRpc('nativeDetach',{binding:digest(token)}))) return reply({},503)
        store.set(NAME,'',{...options,maxAge:0})
    }
    return reply({ok:true})
}

// Called with an authenticated user from the same-origin JSON endpoint.
// The installation marker is public. Only our HttpOnly cookie can identify
// an existing browser binding, and only a fresh intent can create a new one.
export const nativeRequest = async (action:string,input:Input,user:string,db:Client) => {
    if (action==='nativeDetach') return detachNative()
    const store = await cookies()
    const token = store.get(NAME)?.value
    const hasCookie = hex(token)
    const {installation,endpoint,kinds,nonce,enabled} = input
    const isState = action==='state' || action==='nativeState'
    const isRegister = action==='nativeSubscribe'
    const isSettings = action==='nativeSettings'
    if (action==='state' && !hasCookie && installation===undefined) return
    if (action==='subscribe' && !hasCookie) return
    if (installation!==undefined && !hex(installation)) return reply({},400)
    if (endpoint!==undefined && !approvedEndpoint(endpoint)) return reply({},400)
    if (isRegister && (!hex(installation) || !uuid(nonce))) return reply({},400)
    if (isSettings && typeof enabled!=='boolean') return reply({},400)
    if ((isSettings || isRegister) && (user!==input.userId || !Array.isArray(kinds) ||
        kinds.some(n=>typeof n!=='number' || ![1,2,3,5,6].includes(n)) ||
        new Set(kinds).size!==kinds.length)) return reply({},400)
    const available = fcmReady()
    if (isRegister && !available) return reply({},503)
    // A registration response can be lost after the database commits.
    // Install the browser credential before the first consent tap, so the
    // next state read can recover that binding without repeating the swap.
    if (available && isState && installation && !hasCookie) {
        store.set(NAME,randomBytes(32).toString('hex'),{...options,maxAge:31536000})
    }
    let deviceId:Json = null
    if (hasCookie || isRegister) {
        const session = (await db.auth.getClaims()).data?.claims.session_id
        if (typeof session!=='string' || !uuid(session)) return reply({},401)
        const binding = hasCookie ? token : randomBytes(32).toString('hex')
        const args:Input = {binding:digest(binding),userId:user,session}
        if (installation && action!=='subscribe') args.installation=installation
        if (isRegister) Object.assign(args,{nonce,kinds,endpoint})
        if (isSettings) Object.assign(args,{enabled,kinds})
        const result = await nativeRpc(isRegister || isSettings ? action : 'nativeState', args)
        if (!result) return reply({},503)
        if (result.pending) return reply({pending:true})
        deviceId = result.deviceId ?? null
        if (isRegister && deviceId) store.set(NAME,binding,{...options,maxAge:31536000})
    }
    // A browser that already receives app notifications must not subscribe
    // the same profile a second time through its service worker.
    if (action==='subscribe') return deviceId ? reply({},409) : undefined
    if (!isState && !deviceId) return reply({},409)
    const {data,error}=await db.rpc('push_client',{p_action:'state',p_input:endpoint?{endpoint}:{}})
    if (error || !data || typeof data!=='object' || Array.isArray(data) || data.error) return reply({},503)
    return reply({...data,deviceId:deviceId ?? data.deviceId,native:Boolean(deviceId),available,userId:user})
}
