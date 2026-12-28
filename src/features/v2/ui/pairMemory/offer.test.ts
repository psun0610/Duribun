import { describe, expect, it, vi } from 'vitest'
import type { lookup, Memory } from './lookup'
import { createOffer } from './offer'

const perfect:Memory={story:{type:'perfect',key:'receipt',id:'visit'}}

describe('두리의 기억',()=>{
    it('첫 응답을 기다리는 동안 재조회해도 제안을 다시 소비하지 않는다',async()=>{
        let resolveFirst!:(value:Memory)=>void
        const first=new Promise<Memory>(resolve=>{resolveFirst=resolve})
        const read=vi.fn<typeof lookup>().mockReturnValueOnce(first).mockResolvedValueOnce(perfect)
        const offer=createOffer(read,'couple')
        const interrupted=offer()
        const resumed=offer()
        expect(read).toHaveBeenCalledTimes(1)
        resolveFirst(perfect)
        await interrupted
        expect(await resumed).toEqual(perfect)
        expect(read.mock.calls).toEqual([['couple','offer',undefined],['couple','open','visit','receipt']])
    })
    it('타깃이 있는 지도에서도 지워지거나 비공개로 바뀐 후기는 복원하지 않는다',async()=>{
        const read=vi.fn<typeof lookup>().mockResolvedValueOnce(perfect).mockResolvedValueOnce({folds:[]})
        const offer=createOffer(read,'couple','visit')
        await offer()
        expect(await offer()).toEqual({folds:[]})
        expect(read).toHaveBeenCalledWith('couple','offer','visit')
        expect(read).toHaveBeenLastCalledWith('couple','open','visit','receipt')
    })
    it('취향 근거는 재검증하고 연결이 끊기면 숨긴다',async()=>{
        const read=vi.fn<typeof lookup>().mockResolvedValueOnce({story:{type:'taste',key:'taste'}})
            .mockResolvedValueOnce(undefined)
        const offer=createOffer(read,'couple')
        await offer()
        expect(await offer()).toBeUndefined()
        expect(read).toHaveBeenLastCalledWith('couple','open',undefined,'taste')
    })
    it('제안이 없던 화면은 후기 갱신 후 다시 조회할 수 있다',async()=>{
        const read=vi.fn<typeof lookup>().mockResolvedValueOnce({folds:[]}).mockResolvedValueOnce(perfect)
        const offer=createOffer(read,'couple')
        await offer()
        expect(await offer()).toEqual(perfect)
        expect(read).toHaveBeenLastCalledWith('couple','offer',undefined)
    })
})
