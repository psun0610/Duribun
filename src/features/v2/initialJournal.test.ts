import { beforeEach, expect, it, vi } from 'vitest'
import { firstState } from './ui/utils/firstState'
import { initialJournal } from './initialJournal'

const {rpc, auth} = vi.hoisted(() => ({rpc:vi.fn(), auth:vi.fn()}))
vi.mock('@/lib/supabase/server', () => ({
    createServerSupabaseClient: async () => ({rpc}), getServerUser: auth,
}))
const state = {ok:true, status:'active' as const, self:{id:'one'}, coupleId:'pair'}
beforeEach(() => {
    vi.resetAllMocks()
    rpc.mockResolvedValue({data:state})
    auth.mockResolvedValue({id:'one', app_metadata:{}, user_metadata:{}})
})

it('overlaps the first state read with auth and consumes it once across mounts', async () => {
    let confirm!: () => void
    auth.mockReturnValue(new Promise(resolve => {confirm = () => resolve({id:'one',app_metadata:{},user_metadata:{}})}))
    const pending = initialJournal()
    await Promise.resolve()
    expect(rpc).toHaveBeenCalledWith('v2', {p_action:'state', p_input:{}})
    confirm()
    const live = vi.fn().mockResolvedValue({ok:false})
    expect(await firstState(live,pending).run('state')).toEqual(state)
    expect(await firstState(live,pending).run('state')).toEqual({ok:false})
    expect(live).toHaveBeenCalledTimes(1)
})
it('rejects stale, unverified, locked and failed reads', async () => {
    auth.mockResolvedValueOnce(null).mockResolvedValueOnce({id:'two'})
    expect(await initialJournal()).toBeNull()
    expect(await initialJournal()).toBeNull()
    rpc.mockResolvedValueOnce({data:{...state,status:'locked'}}).mockRejectedValueOnce(Error())
    expect(await initialJournal()).toBeNull()
    expect(await initialJournal()).toBeNull()
})
it('falls back to live reads on failure and page restore', async () => {
    const live = vi.fn().mockResolvedValue({ok:false})
    const restored = firstState(live,initialJournal())
    restored.discard()
    await restored.run('state')
    await firstState(live,Promise.resolve(null)).run('state')
    expect(live).toHaveBeenCalledTimes(2)
})
