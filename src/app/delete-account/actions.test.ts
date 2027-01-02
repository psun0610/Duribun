import {beforeEach,expect,it,vi} from 'vitest'
vi.mock('next/cache',()=>({revalidatePath:vi.fn()}))
import {cancelDeletion,submitDeletion} from './actions'
const mocks=vi.hoisted(()=>({getUser:vi.fn(),rpc:vi.fn()}))
vi.mock('@/lib/supabase/server',()=>({createServerSupabaseClient:async()=>({auth:mocks,rpc:mocks.rpc})}))
const form=new FormData()
form.set('confirm','on')
beforeEach(()=>{
    vi.resetAllMocks()
    mocks.getUser.mockResolvedValue({data:{user:{id:'mine'}}})
})
it('requires confirmation from the same authenticated account',async()=>{
    await submitDeletion('mine','',new FormData())
    await submitDeletion('other','',form)
    mocks.getUser.mockResolvedValue({data:{user:null}})
    await submitDeletion('mine','',form)
    expect(mocks.rpc).not.toHaveBeenCalled()
})
it('only reports receipt for a persisted request',async()=>{
    mocks.rpc.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({data:'2027-01-01'})
    expect(await submitDeletion('mine','',form)).not.toBe('received')
    expect(await submitDeletion('mine','',form)).toBe('received')
    expect(mocks.rpc).toHaveBeenCalledWith('account_deletion_request',{p_submit:true})
})

it('checks account identity and server processing state before confirming cancellation',async()=>{
    await cancelDeletion('other','stamp')
    expect(mocks.rpc).not.toHaveBeenCalled()
    mocks.rpc.mockResolvedValueOnce({data:[{processing:true}]}).mockResolvedValueOnce({data:[]})
    expect(await cancelDeletion('mine','stamp')).not.toBe('cancelled')
    expect(await cancelDeletion('mine','stamp')).toBe('cancelled')
    expect(mocks.rpc).toHaveBeenCalledWith('deletion_status',{p_cancel:'stamp'})
})
