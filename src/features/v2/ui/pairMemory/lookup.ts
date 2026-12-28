import { createBrowserSupabaseClient } from '@/lib/supabase/browser'

type Story = {
    key:string
    type:'taste'|'mood'|'perfect'
    count?:number
    id?:string
    evidence?:{id:string; taste:number; mood:number}[]
}
export type Memory = { folded?:boolean; folds?:string[]; story?:Story }

export async function lookup(space:string,op:'offer'|'peek'|'open'|'status'|'fold'|'unfold',id?:string,key?:string) {
    try {
        const {data,error}=await createBrowserSupabaseClient().rpc('pair_memory',{
            p_space:space,p_op:op,p_target:id,p_key:key,
        })
        if (!error && data) return data as Memory
    } catch { /* This extra reading aid must never block the journal. */ }
}
