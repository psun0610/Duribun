import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import type { Result } from '../types'

// An opaque reference fits the existing https-only profile field. It is never
// fetched as a remote URL. Only a current, authenticated profile can resolve it.
const prefix='https://profile.duribun.invalid/v3/'
const token=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
function keyOf(value?:string|null) {
    if (!value?.startsWith(prefix)) return
    const key=value.slice(prefix.length)
    return token.test(key) ? key : undefined
}
export function localAvatars(result:Result) {
    for (const person of [result.self,result.partner]) {
        const key=keyOf(person?.avatarUrl)
        if (key && person) person.avatarUrl='/api/profile-photo/'+key
    }
}
export async function avatarBytes(value:unknown) {
    if (typeof value!=='string'||value.length>540000||!value.startsWith('data:image/jpeg;base64,')) return
    const data=value.slice(23)
    const bytes=Buffer.from(data,'base64')
    if (bytes.length<2 || bytes.toString('base64')!==data || bytes.readUInt16BE(0)!==0xffd8) return
    const sharp=(await import('sharp')).default
    const image=sharp(bytes,{limitInputPixels:512*512,failOn:'warning'})
    const {format,width,height}=await image.metadata()
    if (format!=='jpeg'||!width||width!==height||width>512) return
    // Clip a second time at the trust boundary. Strip EXIF and hidden corners.
    const mask=Buffer.from('<svg width="'+width+'" height="'+height+'"><circle cx="50%" cy="50%" r="50%" fill="white"/></svg>')
    return image.ensureAlpha().composite([{input:mask,blend:'dest-in'}]).webp({quality:88}).toBuffer()
}
const object=(owner:string,key:string)=>'profile-v3/'+owner+'/'+key+'.webp'
export async function persistAvatar(owner:string,crop:unknown,commit:(reference:string)=>Promise<boolean>) {
    const bytes=await avatarBytes(crop).catch(()=>undefined)
    if (!bytes) return false
    const admin=createAdminSupabaseClient()
    const bucket=admin.storage.from('review-photos')
    const current=()=>admin.from('profiles').select('avatar_url').eq('id',owner).maybeSingle()
    const before=await current()
    if (before.error) return false
    const key=crypto.randomUUID()
    const path=object(owner,key)
    const upload=await bucket.upload(path,bytes,{contentType:'image/webp',cacheControl:'0',upsert:false})
    if (upload.error) return false
    // On an ambiguous network failure never delete a potentially committed file.
    const success=await commit(prefix+key)
    const after=await current()
    if (after.error) return false
    if (after.data?.avatar_url!==prefix+key) {
        await bucket.remove([path]).catch(()=>undefined)
        return false
    }
    const previous=keyOf(before.data?.avatar_url)
    if (previous) await bucket.remove([object(owner,previous)]).catch(()=>undefined)
    return success
}
export async function readAvatar(uid:string,state:Result,key:string) {
    if (!token.test(key)||!state.ok||state.self?.id!==uid) return
    const src='/api/profile-photo/'+key
    const isSelf=state.self.avatarUrl===src
    if (!isSelf && (state.status!=='active'||!state.coupleId||state.partner?.avatarUrl!==src)) return
    const admin=createAdminSupabaseClient()
    let owner=uid
    if (!isSelf && state.coupleId) {
        const members=await admin.from('couple_members').select('user_id').eq('couple_id',state.coupleId)
        const peer=members.data?.find(row=>row.user_id!==uid)
        if (!peer||members.data?.length!==2||!members.data.some(row=>row.user_id===uid)) return
        owner=peer.user_id
    }
    const profile=await admin.from('profiles').select('id').eq('id',owner).eq('avatar_url',prefix+key).maybeSingle()
    if (!profile.data) return
    const {data}=await admin.storage.from('review-photos').download(object(owner,key))
    return data??undefined
}
