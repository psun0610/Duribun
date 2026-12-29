import { beforeEach, expect, it, vi } from 'vitest'
import { firstState } from './ui/utils/firstState'
import { homeDocument, initialJournal } from './initialJournal'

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
    const pending = initialJournal().state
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
    expect(await initialJournal().state).toBeNull()
    expect(await initialJournal().state).toBeNull()
    rpc.mockResolvedValueOnce({data:{...state,status:'locked'}}).mockRejectedValueOnce(Error())
    expect(await initialJournal().state).toBeNull()
    expect(await initialJournal().state).toBeNull()
})
it('falls back to live reads on failure and page restore', async () => {
    const live = vi.fn().mockResolvedValue({ok:false})
    const restored = firstState(live,initialJournal().state)
    restored.discard()
    await restored.run('state')
    await firstState(live,Promise.resolve(null)).run('state')
    expect(live).toHaveBeenCalledTimes(2)
})

it('accepts document navigations with or without fetch metadata but excludes speculative reads',()=>{
    expect(homeDocument(new Headers())).toBe(true)
    expect(homeDocument(new Headers({'sec-fetch-mode':'navigate'}))).toBe(true)
    for (const [key,value] of [['purpose','prefetch'],['sec-purpose','prefetch;prerender'],
        ['sec-fetch-mode','cors'],['sec-fetch-dest','iframe'],['next-action','id'],
        ['rsc','1'],['next-router-prefetch','1'],['next-router-state-tree','state']]) {
        expect(homeDocument(new Headers({[key]:value}))).toBe(false)
    }
})

const id = '11111111-1111-4111-8111-111111111111'
const visit = {id,kind:'visited',liveQuery:'PRIVATE_QUERY',date:'2026-01-01',version:1}
const list = {ok:true,items:[visit],total:1,counts:{visited:1},regions:[],hasMore:false}
it('streams state independently, rechecks membership, strips the query and never contacts Kakao', async()=>{
    const network = vi.fn()
    vi.stubGlobal('fetch',network)
    try {
        let finish!: () => void
        rpc.mockResolvedValueOnce({data:state}).mockImplementationOnce(()=>new Promise(resolve=>{
            finish=()=>resolve({data:structuredClone(list)})
        }))
        const home = initialJournal()
        expect(await home.state).toEqual(state)
        expect(rpc.mock.calls[1][1].p_action).toBe('list')
        finish()
        const visits = await home.visits
        expect(visits?.snapshot.items?.[0].live).toBe('loading')
        expect(visits?.priority).toEqual([id])
        expect(JSON.stringify(visits)).not.toContain('PRIVATE_QUERY')
        expect(rpc.mock.calls.map(c=>c[1].p_action)).toEqual(['state','list','state'])
        expect(network).not.toHaveBeenCalled()
    } finally { vi.unstubAllGlobals() }
})
it('leaves authored latest and ranked visits unqueried without replacing them with older records',async()=>{
    const items = [0,1,2,3].map(index => ({...visit,id:crypto.randomUUID(),category:'restaurant',
        userPlaceName:index===3 ? null : '직접 쓴 제목',myRated:true,partnerRated:true,average:5-index}))
    rpc.mockResolvedValueOnce({data:state}).mockResolvedValueOnce({data:{
        ...list,items,total:items.length,counts:{visited:items.length},
    }})
    const visits = await initialJournal().visits
    expect(visits?.priority).toEqual([])
    expect(visits?.snapshot.items?.every(p=>p.live==='loading')).toBe(true)
    expect(JSON.stringify(visits)).not.toContain('PRIVATE_QUERY')
})
it('never embeds a partial, locked, changed-couple or onboarding list',async()=>{
    for (const last of [{...state,coupleId:'other'},{...state,status:'locked'},{...state,self:{id:'other'}}]){
        rpc.mockResolvedValueOnce({data:state}).mockResolvedValueOnce({data:list}).mockResolvedValueOnce({data:last})
        expect(await initialJournal().visits).toBeNull()
    }
    rpc.mockResolvedValueOnce({data:state}).mockResolvedValueOnce({data:{...list,hasMore:true,total:251}})
    expect(await initialJournal().visits).toBeNull()
    rpc.mockResolvedValueOnce({data:{...state,pair:{guide:'new'}}})
    expect(await initialJournal().visits).toBeNull()
    expect(rpc).toHaveBeenCalledTimes(12)
})
