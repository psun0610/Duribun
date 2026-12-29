import { socialStore } from '@/features/v2/social/store'
import { isId } from '@/features/v2/gateway'
import { safePath } from '@/features/v2/image'
import { downloadPhoto } from '@/features/v2/photos'

const headers = {'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff','Content-Type':'image/webp'}
const missing=()=>new Response(null,{status:404,headers})

export async function GET(req:Request) {
    try {
        const q=new URL(req.url).searchParams
        const [space,post,photo]=['space','post','photo'].map(k=>q.get(k))
        if (!isId(space)||!isId(post)||!isId(photo)) return missing()
        const store=await socialStore(space)
        if (!store) return missing()
        const result=await store('photo',{post,photo})
        if (!result.ok || !result.path || !safePath(result.path)) return missing()
        const bytes=await downloadPhoto(result.path,q.get('full')!=='1')
        if (!bytes || (await store('photo',{post,photo})).path!==result.path) return missing()
        return new Response(new Uint8Array(bytes),{headers})
    } catch {return missing()}
}
