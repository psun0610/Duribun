'use server'

import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function monthLine(space:string,month:string,edit?:{line:string;revision:number}) {
    if(typeof space!=='string' || typeof month!=='string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
        (edit!==undefined && (!edit || typeof edit.line!=='string' || edit.line.length>150 || !Number.isInteger(edit.revision)))) return null
    const db=await createServerSupabaseClient()
    const {data,error}=await db.rpc('journal_month',{
        p_space:space,p_month:month,...(edit ? {p_line:edit.line,p_revision:edit.revision} : {}),
    })
    if(error || !data || typeof data!=='object' || Array.isArray(data)) return null
    if(data.error==='stale') return 'stale'
    if(!data.ok || typeof data.line!=='string' || typeof data.revision!=='number') return null
    return {line:data.line,revision:data.revision}
}
