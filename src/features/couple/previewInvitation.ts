'use server'

import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function previewInvitation(code:string) {
    if(typeof code!=='string' || !/^[A-Z0-9]{6}$/.test(code)) return {error:'invalid'}
    const client=await createServerSupabaseClient()
    const {data,error}=await client.rpc('journal_invitation',{p_code:code})
    if(error || !data || typeof data!=='object' || Array.isArray(data)) return {error:'unavailable'}
    if(!data.ok || typeof data.sender!=='string') return {error:data.error==='limit'?'limit':'not_found'}
    return {sender:data.sender}
}
