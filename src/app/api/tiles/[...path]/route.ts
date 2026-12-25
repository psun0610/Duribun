// This route serves only the public basemap. No client headers or place data go upstream.
const SOURCE = 'https://tiles.openfreemap.org/planet'
const TEMPLATE = /^https:\/\/tiles\.openfreemap\.org\/planet\/(\d{8}_\d{6}_pt)\/\{z\}\/\{x\}\/\{y\}\.pbf$/
const HEADERS = { 'User-Agent': 'Duribun map (https://duribun.vercel.app)' }

const isMapTile = (path: string[]) => {
    if (path.length !== 3 || path.some(part => !/^(0|[1-9]\d{0,4})$/.test(part))) return false
    const [z, x, y] = path.map(Number)
    if (z < 4 || z > 14) return false
    const n = 2 ** z
    const lon = (v: number) => v / n * 360 - 180
    const lat = (v: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI
    return lon(x) < 138 && lon(x + 1) > 118 && lat(y) > 28 && lat(y + 1) < 43
}

export async function GET(request: Request, {params}: {params: Promise<{ path: string[] }>}) {
    const {path} = await params
    if (new URL(request.url).search || !isMapTile(path)) return new Response(null, {status: 404})
    try {
        const catalog = await fetch(SOURCE, {
            headers: HEADERS, redirect: 'error', signal: AbortSignal.timeout(5000), next: {revalidate: 3600},
        })
        if (!catalog.ok) throw Error()
        const version = TEMPLATE.exec((await catalog.json()).tiles?.[0])?.[1]
        if (!version) throw Error()
        const tile = await fetch(SOURCE + '/' + version + '/' + path.join('/') + '.pbf', {
            headers: HEADERS, redirect: 'error', signal: AbortSignal.timeout(8000),
        })
        if (!tile.ok || tile.headers.get('content-type')?.includes('text/html')) throw Error()
        return new Response(tile.body, { headers: {
            'Content-Type': 'application/vnd.mapbox-vector-tile',
            'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400',
            'Cross-Origin-Resource-Policy': 'same-origin',
            'X-Content-Type-Options': 'nosniff',
        } })
    } catch {
        return new Response(null, {status: 502, headers: {'Cache-Control': 'no-store'}})
    }
}
