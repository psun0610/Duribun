import { gateway } from '@/features/v2/gateway'
import { readAvatar } from '@/features/v2/avatar/privateAvatar'

const headers = {
    'Cache-Control':'private, no-store',
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
    'Content-Type':'image/webp',
}

export async function GET(req:Request, {params}:{params:Promise<{key:string}>}) {
    const missing=()=>new Response(null,{status:404,headers})
    if (req.headers.get('sec-fetch-site')==='cross-site') return missing()
    try {
        const db=await gateway()
        if (!db) return missing()
        const photo=await readAvatar(db.uid,await db.call('state'),(await params).key)
        return photo ? new Response(photo,{headers}) : missing()
    } catch {
        return missing()
    }
}
