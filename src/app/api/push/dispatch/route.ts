import webPush from 'web-push'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { sendNativePush } from '@/features/v2/fcmServer'
import { approvedEndpoint } from '@/features/v2/webPush'

export const runtime = 'nodejs'
export const maxDuration = 45

type Device = {id:string; subscription:{endpoint:string; keys:{p256dh:string; auth:string}}}
type Delivery = {id:string; kind:number; devices:Device[]}

// An opaque ticket is issued by Postgres and consumed once. No persistent secrets in cron jobs.
export async function POST(req:Request) {
    const token = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9-]{36})$/i)?.[1]
    const reject = () => new Response(null, {status:403})
    if (!token) return reject()
    const db = createAdminSupabaseClient()
    const ticket = await db.rpc('push_redeem',{p_ticket: token})
    if (ticket.data !== true) return reject()
    const privateKey = process.env.PUSH_VAPID_PRIVATE_KEY?.trim()
    const publicKey = process.env.PUSH_VAPID_PUBLIC_KEY?.trim()
    if (!privateKey || !publicKey) return new Response(null,{status:503})
    const vapidDetails = {subject:'https://duribun.vercel.app', publicKey, privateKey}
    const {data,error} = await db.rpc('push_claim',{p_limit: 50})
    if (error || !Array.isArray(data)) return new Response(null,{status:503})
    const results = await Promise.all((data as Delivery[]).map(async job => {
        const expired:string[] = []
        const sent = await Promise.all(job.devices.map(async ({id,subscription}) => {
            if (![1,2,3,5,6,7].includes(job.kind)) return false
            if (/^fcm:[0-9a-f]{64}$/.test(subscription.endpoint)) {
                const outcome = await sendNativePush(subscription.keys?.p256dh,job.id,id,job.kind)
                if (outcome === 'expired') expired.push(id)
                return outcome === 'sent'
            }
            if (!approvedEndpoint(subscription.endpoint)) return false
            try {
                await webPush.sendNotification(subscription, JSON.stringify({id:job.id,device:id}), {
                    vapidDetails, TTL:job.kind===7 ? 3600 : 300, urgency:'high',
                    topic:job.id.replaceAll('-',''), timeout:7000,
                })
                return true
            } catch (err) {
                if (err instanceof webPush.WebPushError && [404,410].includes(err.statusCode)) expired.push(id)
                return false
            }
        }))
        const finish = await db.rpc('push_finish',{p_id:job.id,p_sent:sent.some(Boolean),p_expired:expired})
        return !finish.error && finish.data === true
    }))
    return new Response(null,{status:results.every(Boolean)?204:503})
}
