import { beforeEach, describe, expect, it, vi } from 'vitest'
import { socialAction } from './actions'
import { verdict } from './model'
import type { Raw } from './store'
import type { Place } from '../types'

const {rpc,resolve,open}=vi.hoisted(()=>({rpc:vi.fn(),resolve:vi.fn(),open:vi.fn()}))
vi.mock('./store',()=>({socialStore:open}))
vi.mock('../gateway',()=>({isId:(id:unknown)=>typeof id==='string'&&id.length===36}))
vi.mock('../live',()=>({prepareLookups:(list:Place[])=>list,resolveLookups:resolve}))

const space='10000000-0000-0000-0000-000000000000'
const post='20000000-0000-0000-0000-000000000000'
const card:Raw={
    id:post,_provider:'70604',_query:'서울 private-keyword',_region:'서울',
    title:'공개 프로필',intro:'',handle:'profile',scope:2,friend:false,following:false,
    followers:0,follows:0,count:1,mine:false,saved:false,photos:[],tags:[],
    reviews:[{vote:'yes'},{vote:'no'}],average:4.8,
}

describe('discovery projection',()=>{
    beforeEach(()=>{
        vi.resetAllMocks()
        open.mockResolvedValue(rpc)
        rpc.mockResolvedValue({ok:true,cards:[card]})
        resolve.mockImplementation((list:Place[])=>{
            for (const row of list) Object.assign(row,{live:'found',liveName:'현재 지점',address:'서울 주소'})
            return false
        })
    })
    it('uses current address, repeats authorization and removes private link data before serialization', async()=>{
        const result=await socialAction(space,'feed')
        expect(rpc).toHaveBeenCalledTimes(2)
        expect(resolve).toHaveBeenCalledTimes(1)
        expect(result.cards?.[0]).toMatchObject({name:'현재 지점',address:'서울 주소'})
        expect(JSON.stringify(result)).not.toMatch(/private-keyword|_provider|_region|_query|70604/)
        expect(verdict(result.cards![0])).toBe('')
    })
    it('drops a stale branch or withdrawn post while lookup is pending',async()=>{
        rpc.mockResolvedValueOnce({ok:true,cards:[card]}).mockResolvedValueOnce({ok:true,cards:[]})
        expect((await socialAction(space,'feed')).cards).toEqual([])
        resolve.mockImplementationOnce(()=>false)
        expect((await socialAction(space,'feed')).cards).toEqual([])
        rpc.mockResolvedValueOnce({ok:true,cards:[card]}).mockResolvedValueOnce({ok:true,cards:[{...card,_provider:'998'}]})
        expect((await socialAction(space,'feed')).cards).toEqual([])
    })
    it('rejects private operations and identity overrides',async()=>{
        expect((await socialAction(space,'photo' as never)).ok).toBe(false)
        expect(open).not.toHaveBeenCalled()
        await socialAction(space,'settings',{entry:post,space:'forged'} as never)
        expect(rpc.mock.calls[0][1]).not.toHaveProperty('space')
        expect(resolve).not.toHaveBeenCalled()
    })
    it('previews the authorized projection only for the current visit and second check',async()=>{
        const own={...card,mine:true}
        const input={entry:post,inspect:true}
        rpc.mockResolvedValue({ok:true,card:own,publishedFields:5,manual:false})
        const result=await socialAction(space,'settings',input)
        expect(result.projection?.name).toBe('현재 지점')
        expect(result.publishedFields).toBe(5)
        expect(result.manual).toBe(false)
        expect(JSON.stringify(result)).not.toMatch(/private-keyword|_provider|_region|_query|70604/)
        rpc.mockResolvedValueOnce({ok:true,card:own}).mockResolvedValueOnce({ok:true,card:null})
        expect((await socialAction(space,'settings',input)).projection).toBeUndefined()
        rpc.mockResolvedValueOnce({ok:true,card:own})
        expect((await socialAction(space,'settings',{entry:post})).projection).toBeUndefined()
        expect(resolve).toHaveBeenCalledTimes(2)
    })
    it('requires the new owner to supply a matching independent lookup',async()=>{
        rpc.mockResolvedValueOnce({ok:true,card})
        const res=await socialAction(space,'pick',{post,area:'제주',label:'ours'})
        expect(res.ok).toBe(false)
        expect(resolve).not.toHaveBeenCalled()
        rpc.mockResolvedValueOnce({ok:true,card}).mockResolvedValueOnce({ok:true,saved:'saved'})
        expect((await socialAction(space,'pick',{post,area:'서울',label:'ours'})).saved).toBe('saved')
        expect(resolve.mock.calls[0][0][0].liveQuery).toBe('서울 ours')
        expect(rpc).toHaveBeenLastCalledWith('pick',{post,area:'서울',label:'ours',provider:'70604'})
    })
})
