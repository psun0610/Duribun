'use server'
import {revalidatePath} from 'next/cache'
import {createServerSupabaseClient} from '@/lib/supabase/server'

export async function submitDeletion(subject:string,_state:string,form:FormData):Promise<string>{
    if(form.get('confirm')!=='on')return '삭제 안내를 먼저 확인해 주세요.'
    try{
        const client=await createServerSupabaseClient()
        const {data:{user},error}=await client.auth.getUser()
        if(error || !user || user.id!==subject)return '로그인 상태가 바뀌었어요. 계정을 다시 확인해 주세요.'
        const saved=await client.rpc('account_deletion_request',{p_submit:true})
        if(!saved.error && saved.data){
            revalidatePath('/delete-account')
            return 'received'
        }
    }catch{ /* Retrying is safe because each account has a single request. */ }
    return '접수 여부를 확인하지 못했어요. 다시 시도해 주세요.'
}

export async function cancelDeletion(subject:string,receipt:string):Promise<string>{
    try{
        const client=await createServerSupabaseClient()
        const {data:{user},error}=await client.auth.getUser()
        if(error || !user || user.id!==subject)return '로그인 상태가 바뀌었어요. 계정을 다시 확인해 주세요.'
        const result=await client.rpc('deletion_status',{p_cancel:receipt})
        if(!result.error && result.data){
            revalidatePath('/delete-account')
            return result.data.length ? '요청 상태가 변경됐어요. 현재 접수 내역을 확인해 주세요.' : 'cancelled'
        }
    }catch{ /* The response may have been lost. */ }
    return '취소 여부를 확인하지 못했어요. 접수 내역을 다시 확인해 주세요.'
}
