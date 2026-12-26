import { expect, it, vi } from 'vitest'
import { GET } from './route'

const gateway=vi.hoisted(()=>vi.fn())
vi.mock('@/features/v2/gateway',()=>({gateway}))

it('requires the active user and returns only the wardrobe snapshot without caching',async()=>{
    gateway.mockResolvedValueOnce(null)
    expect((await GET()).status).toBe(401)
    const result={ok:true,status:'active',coupleId:'pair',self:{id:'me',displayName:'private'},growth:{revision:2}}
    const call=vi.fn().mockResolvedValueOnce({...result,status:'locked'})
        .mockResolvedValueOnce({...result,self:{id:'other'}}).mockResolvedValueOnce(result)
    gateway.mockResolvedValue({uid:'me',call})
    expect((await GET()).status).toBe(403)
    expect((await GET()).status).toBe(403)
    const response=await GET()
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({coupleId:'pair',userId:'me',growth:{revision:2}})
})
