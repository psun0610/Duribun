import { gateway } from '@/features/v2/gateway'
import { safePath } from '@/features/v2/image'
import { downloadPhoto, thumbnailPrefix } from '@/features/v2/photos'
import { recordUsage } from '@/features/v2/usage'

const headers = {
    'Cache-Control': 'private, no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
}
const unavailable = () => new Response(null, { status: 404, headers })

export async function GET(request: Request) {
    const query = new URL(request.url).searchParams
    const path = query.get('path')
    if (!path || !safePath(path) || path.startsWith(thumbnailPrefix)) return unavailable()
    try {
        const db = await gateway()
        if (!db || !(await db.call('photo', { path })).ok) return unavailable()
        const thumb = query.get('thumb') === '1'
        const image = await downloadPhoto(path, thumb)
        if (!image || !(await db.call('photo', { path })).ok) return unavailable()
        recordUsage(thumb ? 'thumbnail' : 'photo', image.byteLength)
        return new Response(new Uint8Array(image), {
            headers: { ...headers, 'Content-Type': 'image/webp' },
        })
    } catch {
        return unavailable()
    }
}
