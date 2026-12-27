import { expect, it, vi } from 'vitest'
import { GET } from './route'

const gateway=vi.hoisted(()=>vi.fn())
vi.mock('@/features/v2/gateway',()=>({gateway}))
const request = new Request('https://example.test/api/wardrobe?v=8')

it('requires the active user and returns only the wardrobe snapshot without caching',async()=>{
    gateway.mockResolvedValueOnce(null)
    expect((await GET(request)).status).toBe(401)
    const result={ok:true,status:'active',coupleId:'pair',self:{id:'me',displayName:'private'},growth:{revision:2}}
    const call=vi.fn().mockResolvedValueOnce({...result,status:'locked'})
        .mockResolvedValueOnce({...result,self:{id:'other'}}).mockResolvedValueOnce(result)
    gateway.mockResolvedValue({uid:'me',call})
    expect((await GET(request)).status).toBe(403)
    expect((await GET(request)).status).toBe(403)
    const response=await GET(request)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({coupleId:'pair',userId:'me',growth:{revision:2}})
})

it('protects tabs opened before the room release from unknown ornaments',async()=>{
    const call=async()=>({ok:true,status:'active',coupleId:'pair',self:{id:'me'},growth:{revision:3,item:'pudding'}})
    gateway.mockResolvedValue({uid:'me',call})
    const legacy=await GET(new Request('https://example.test/api/wardrobe'))
    expect((await legacy.json()).growth.item).toBe('none')
    expect((await (await GET(request)).json()).growth.item).toBe('pudding')
})
