import { parseVitals } from '@/lib/vitals'

const reject = () => new Response(null,{status:400})

export async function POST(request: Request) {
    const length = Number(request.headers.get('content-length'))
    if (!Number.isInteger(length) || length<2 || length>160 ||
        request.headers.get('origin') !== new URL(request.url).origin ||
        request.headers.get('content-type') !== 'application/json' ||
        request.headers.has('content-encoding') ||
        request.headers.has('cookie') || request.headers.has('authorization')) return reject()
    const values = parseVitals(await request.json().catch(()=>null))
    if (!values) return reject()
    // No request, identity, route/query, element attribution or metric IDs.
    console.info('journal-vitals-v1 '+JSON.stringify(values))
    return new Response(null, {status:204})
}
