import { expect, it, vi } from 'vitest'
import { POST } from '@/app/api/vitals/route'
import { parseVitals } from './vitals'

const request = (data:unknown, headers:Record<string,string>={}) => {
    const body = JSON.stringify(data)
    return new Request('https://example.org/api/vitals', {method:'POST', headers:{
        'content-length':String(body.length), origin:'https://example.org',
        'content-type':'application/json', ...headers,
    },body})
}
it('only logs rounded journal metrics, never attribution, urls, cookies or identifiers',async()=>{
    const log = vi.spyOn(console,'info').mockImplementation(()=>undefined)
    try {
        expect((await POST(request({LCP:1211.1,CLS:0.02138,INP:32}))).status).toBe(204)
        expect(log).toHaveBeenCalledWith('journal-vitals-v1 {"LCP":1211,"CLS":0.021,"INP":32}')
        for (const body of [{LCP:'1'},{LCP:40,id:12},{FCP:0,url:'/'},[],{},null,{LCP:400000},{CLS:-1}])
            expect((await POST(request(body))).status).toBe(400)
        for (const headers of [{origin:'https://foreign.org'},{cookie:'bad=1'},{authorization:'x'},
            {'content-length':'1000'},{'content-length':''}] as Record<string,string>[])
            expect((await POST(request({LCP:1},headers))).status).toBe(400)
        expect(log).toHaveBeenCalledTimes(1)
        expect(parseVitals({TTFB:34.1,FCP:510.5})).toEqual({TTFB:34,FCP:511})
    } finally { log.mockRestore() }
})
