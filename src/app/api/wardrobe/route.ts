import { gateway } from '@/features/v2/gateway'

const headers = {
    'Cache-Control':'private, no-store',
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
}

// No caller-provided identifiers. The existing authenticated RPC resolves membership.
export async function GET() {
    try {
        const db=await gateway()
        if (!db) return new Response(null,{status:401,headers})
        const result=await db.call('state')
        if (!result.ok) return new Response(null,{status:503,headers})
        if (result.status!=='active' || !result.coupleId || result.self?.id!==db.uid || !result.growth) {
            return new Response(null,{status:403,headers})
        }
        return Response.json({coupleId:result.coupleId,userId:db.uid,growth:result.growth},{headers})
    } catch {
        return new Response(null,{status:503,headers})
    }
}
