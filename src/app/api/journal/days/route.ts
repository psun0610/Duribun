import { gateway, isId } from '@/features/v2/gateway'
import type { Json } from '@/types/database'

const headers = {
    'Cache-Control':'private, no-store',
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
}
const fail = (status:number) => Response.json({ok:false},{headers,status})

async function handle(request:Request) {
    const url = new URL(request.url)
    const space = url.searchParams.get('space')
    const account = url.searchParams.get('account')
    if (!isId(space) || !isId(account)) return fail(400)
    try {
        let input:Json = {op:'read'}
        if (request.method === 'POST') {
            if (request.headers.get('origin') !== url.origin) return fail(403)
            if (request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
                Number(request.headers.get('content-length')) > 100000) return fail(400)
            const text = await request.text()
            if (text.length > 100000) return fail(400)
            input = JSON.parse(text)
            if (!input || typeof input !== 'object' || Array.isArray(input) || input.op !== 'save') return fail(400)
        }
        const identity = await gateway()
        if (!identity || identity.uid !== account) return fail(403)
        const {data,error} = await identity.client.rpc('journal_days',{p_space:space,p_data:input})
        if (error || !data || typeof data !== 'object' || Array.isArray(data)) return fail(503)
        if (!data.ok) return fail(data.error === 'forbidden' ? 403 : data.error === 'stale' ? 409 : 400)
        return Response.json(data,{headers})
    } catch (error) {
        return fail(error instanceof SyntaxError ? 400 : 503)
    }
}
export {handle as GET,handle as POST}
