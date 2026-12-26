import { expect, it, vi } from 'vitest'
import type { Result } from '@/features/v2/types'
import { inviteValue, resolveMembership } from './connect'

it('accepts pasted codes and counts names in code points', () => {
    expect(inviteValue('join', '  k7D2p9 ')).toBe('K7D2P9')
    expect(inviteValue('create', ' 산책단 ')).toBe('산책단')
    expect(inviteValue('create', '𠮷'.repeat(20))).toHaveLength(40)
    expect(inviteValue('create', '가'.repeat(21))).toBe('')
})
it.each(['abc', 'a b cd', 'abcdefg', 'ßabcd', '!!!???'])('rejects malformed invitation %s', code => {
    expect(inviteValue('join', code)).toBe('')
})
it('reads existing invitation before offering a retry after an interrupted creation', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('connection lost'))
        .mockResolvedValueOnce({ok:true,status:'waiting',code:'ABC123'})
    const {latest} = await resolveMembership(run, 'create', {name:'산책단'})
    expect(latest.code).toBe('ABC123')
    expect(run.mock.calls.map(call => call[0])).toEqual(['create','state'])
})
it('reports actual membership when a partner joins before cancellation', async () => {
    const run = vi.fn().mockResolvedValueOnce({ok:false,error:'connected'})
        .mockResolvedValueOnce({ok:true,status:'active', partner:{displayName:'윤서'}})
    const {latest} = await resolveMembership(run, 'cancelInvite', {coupleId:'a'})
    expect(run).toHaveBeenCalledWith('cancelInvite', {coupleId:'a', requestId:expect.any(String)})
    expect(latest.status).toBe('active')
    expect(latest.partner?.displayName).toBe('윤서')
})
it.each(['full','locked','self_code','already_member','not_found'])('retains %s join feedback through state refresh', async error => {
    const latest: Result = {ok:true,status:'none'}
    const run = vi.fn().mockResolvedValueOnce({ok:false,error}).mockResolvedValueOnce(latest)
    const response = await resolveMembership(run,'join',{code:'ABC123'})
    expect(response.change?.error).toBe(error)
    expect(response.latest).toEqual(latest)
    expect(response.joined).toBeUndefined()
})

it('uses the original join request for delivery only once active membership is confirmed', async () => {
    const run = vi.fn().mockResolvedValueOnce({ok:true})
        .mockResolvedValueOnce({ok:true,status:'active',coupleId:'pair'})
    const result = await resolveMembership(run,'join',{code:'ABC123'})
    expect(result.joined).toEqual(expect.any(String))
    expect(result.joined).toBe(run.mock.calls[0][1].requestId)
    expect(run.mock.calls.map(([action])=>action)).toEqual(['join','state'])
})

it.each(['waiting','locked','none'])('does not retry a join notification after a transition to %s',async status=>{
    const run = vi.fn().mockResolvedValueOnce({ok:true}).mockResolvedValueOnce({ok:true,status})
    expect((await resolveMembership(run,'join',{code:'ABC123'})).joined).toBeUndefined()
})
