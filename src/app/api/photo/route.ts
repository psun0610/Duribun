import { gateway } from '@/features/v2/gateway'
import { convertPhoto, safePath } from '@/features/v2/image'
import { photoBucket } from '@/features/v2/photos'

const headers = {
    'Cache-Control': 'private, no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
}
const unavailable = () => new Response(null, { status: 404, headers })

export async function GET(request: Request) {
    const query = new URL(request.url).searchParams
    const path = query.get('path')
    if (!path || !safePath(path)) return unavailable()
    try {
        const db = await gateway()
        if (!db || !(await db.call('photo', { path })).ok) return unavailable()
        const { data } = await photoBucket().download(path)
        if (!data) return unavailable()
        const bytes = Buffer.from(await data.arrayBuffer())
        const image = query.get('thumb') === '1' || !path.startsWith('v2/')
            ? await convertPhoto(bytes, query.get('thumb') === '1')
            : bytes
        if (!(await db.call('photo', { path })).ok) return unavailable()
        return new Response(new Uint8Array(image), {
            headers: { ...headers, 'Content-Type': 'image/webp' },
        })
    } catch {
        return unavailable()
    }
}
