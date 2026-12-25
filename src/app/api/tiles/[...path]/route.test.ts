import { afterEach, expect, it, vi } from 'vitest'

import { GET } from './route'

afterEach(()=>vi.unstubAllGlobals())

const run = (path:string[]) => GET(new Request('https://example.org/api/tiles/'+path.join('/'),{
    headers:{cookie:'session=test',referer:'https://example.org/private'},
}), {params:Promise.resolve({path})})

it('accepts only map tile numbers in the allowed area',async()=>{
    const upstream=vi.fn()
    vi.stubGlobal('fetch',upstream)
    for (const path of [['13','0','0'],['6','54','24.0'],['6','54','24','x'],['5','26','-1'],['16','1','2']]) {
        expect((await run(path)).status).toBe(404)
    }
    expect(upstream).not.toHaveBeenCalled()
})
it('ignores unexpected upstream URLs',async()=>{
    const upstream=vi.fn().mockResolvedValue(Response.json({tiles:['https://example.org/{z}/{x}/{y}.pbf']}))
    vi.stubGlobal('fetch',upstream)
    expect((await run(['6','54','24'])).status).toBe(502)
    expect(upstream).toHaveBeenCalledTimes(1)
})
it('never passes a cookie or referrer upstream and caches public tiles',async()=>{
    const source='https://tiles.openfreemap.org/planet/20261220_080001_pt/'
    const upstream=vi.fn().mockResolvedValueOnce(Response.json({tiles:[source+'{z}/{x}/{y}.pbf']}))
        .mockResolvedValueOnce(new Response(new Uint8Array([1,2])))
    vi.stubGlobal('fetch',upstream)
    const response=await run(['6','54','24'])
    expect(response.status).toBe(200)
    expect(upstream.mock.calls[1][0]).toBe(source+'6/54/24.pbf')
    for (const [,options] of upstream.mock.calls) {
        expect(options.redirect).toBe('error')
        expect(Object.keys(options.headers)).toEqual(['User-Agent'])
    }
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=')
})
