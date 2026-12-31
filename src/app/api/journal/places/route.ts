import { failure, gateway, isId } from '@/features/v2/gateway'
import { placeStream, type PlaceLine, type PlaceRequest } from '@/features/v2/placeStream'

const headers = {
    'Content-Type':'application/x-ndjson; charset=utf-8',
    'Cache-Control':'private, no-store, no-transform',
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
    'X-Accel-Buffering':'no',
}
const encoder = new TextEncoder()
const line = (value: PlaceLine) => encoder.encode(JSON.stringify(value) + '\n')
const fail = (status: number, code: string) => new Response(line(failure(code)), {status, headers})
const maxBytes = 24 * 1024

async function readInput(request: Request): Promise<PlaceRequest | undefined> {
    if (request.headers.get('origin') !== new URL(request.url).origin ||
        request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
        Number(request.headers.get('content-length')) > maxBytes || !request.body) return
    // A chunked request may have no Content-Length.
    const reader = request.body.getReader()
    const decoder = new TextDecoder('utf-8', {fatal:true})
    let bytes = 0
    let text = ''
    for (;;) {
        const {done, value} = await reader.read()
        if (done) break
        bytes += value.byteLength
        if (bytes > maxBytes) {
            await reader.cancel()
            return
        }
        text += decoder.decode(value, {stream:true})
    }
    const body = JSON.parse(text + decoder.decode())
    if (!body || Object.keys(body).length !== (body.ids === undefined && body.changedIds === undefined ? 4 : 5) ||
        (body.ids !== undefined && (!Array.isArray(body.ids) || body.ids.length > 20 || !body.ids.every(isId))) ||
        (body.changedIds !== undefined && (!Array.isArray(body.changedIds) || !body.changedIds.length ||
            body.changedIds.length > 20 || !body.changedIds.every(isId))) ||
        !isId(body.userId) || !isId(body.coupleId) ||
        !['visited','candidate','legacy'].includes(body.kind) ||
        !Array.isArray(body.known) || body.known.length > 500 || !body.known.every(isId)) return
    return {...body, home:request.headers.get('X-Duribun-Map')==='home'}
}

export async function POST(request: Request) {
    const input = await readInput(request).catch(() => undefined)
    if (!input) return fail(400, 'invalid')
    try {
        const db = await gateway()
        if (!db || db.uid !== input.userId) return fail(401, 'unauthorized')
        const stop = new AbortController()
        const signal = AbortSignal.any([request.signal, stop.signal])
        const stream = placeStream(db, input, signal)
        return new Response(new ReadableStream({
            async pull(controller) {
                try {
                    const next = await stream.next()
                    if (signal.aborted || next.done) controller.close()
                    else controller.enqueue(line(next.value))
                } catch {
                    if (!signal.aborted) controller.enqueue(line(failure()))
                    if (!stop.signal.aborted) controller.close()
                }
            },
            async cancel() {
                stop.abort()
                await stream.return(undefined)
            },
        }), {headers})
    } catch {
        return fail(503, 'unavailable')
    }
}
