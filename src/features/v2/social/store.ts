import 'server-only'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { gateway, isId } from '../gateway'
import type { Post, Reply } from './model'

export type Raw = Omit<Post,'name'|'address'> & { _query:string; _provider:string; _region:string }
type Result=Omit<Reply,'cards'> & { cards?:Raw[]; card?:Raw; path?:string }
type Call = (name:'v2_social',args:{
    p_user:string;p_space:string;p_action:string;p_input:Record<string,unknown>
})=>Promise<{data:Result|null;error:unknown}>

// The private lookup term and storage path are restricted to this server module.
// Both the verified viewer and the expected couple are required on every call.
export async function socialStore(space:string) {
    if (!isId(space)) return
    const db=await gateway()
    if (!db) return
    const admin=createAdminSupabaseClient()
    const rpc=admin.rpc.bind(admin) as unknown as Call
    return async (action:string,input:Record<string,unknown>):Promise<Result>=>{
        const {data,error}=await rpc('v2_social',{p_user:db.uid,p_space:space,p_action:action,p_input:input})
        return error || !data ? {ok:false,error:'unavailable'} : data
    }
}
