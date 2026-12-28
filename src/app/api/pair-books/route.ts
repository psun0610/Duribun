import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { gateway, isId } from '@/features/v2/gateway'
import { isBookData, pairInput } from '@/features/v2/pairBooksInput'
import { convertPhoto } from '@/features/v2/image'
import { photoBucket } from '@/features/v2/photos'
import { partBytes } from '@/features/v2/types'
import type { Json } from '@/types/database'

const headers = {
    'Cache-Control':'private, no-store',
    'Cross-Origin-Resource-Policy':'same-origin',
    'X-Content-Type-Options':'nosniff',
}
const fail = (status = 400) => Response.json({ok:false},{status,headers})
const result = (data:Record<string,unknown>) => data.ok
    ? Response.json(data,{headers}) : fail(data.error === 'stale' ? 409 : data.error === 'forbidden' ? 403 : 400)

async function api(request:Request) {
    const url = new URL(request.url)
    const space = url.searchParams.get('space')
    const uid = url.searchParams.get('account')
    if (!isId(space) || !isId(uid)) return fail()
    const identity = await gateway()
    if (!identity || identity.uid !== uid) return fail(403)
    const admin = createAdminSupabaseClient()
    const call = async (op:string,input:Json) => {
        const {data,error} = await admin.rpc('pair_books',{p_actor:uid,p_space:space,p_op:op,p_data:input})
        if (error || !isBookData(data)) throw new Error('books')
        return data
    }
    if (request.method === 'GET') {
        const id = url.searchParams.get('id')
        const mode = url.searchParams.get('op')
        if (!mode) return result(await call('snapshot',{}))
        if (!isId(id)) return fail()
        if (mode === 'page') return result(await call('page',{id}))
        if (mode !== 'photo') return fail()
        const {path} = await call('photo',{id})
        if (typeof path !== 'string') return fail(403)
        const {data} = await photoBucket().download(path)
        return data ? new Response(data,{headers:{...headers,'Content-Type':'image/webp'}}) : fail(404)
    }
    if (request.headers.get('origin') !== url.origin ||
        Number(request.headers.get('content-length')) > partBytes + 4096) return fail()
    const content = request.headers.get('content-type')?.split(';')[0]
    if (content === 'application/json') {
        const text = await request.text()
        if (text.length > 950000) return fail()
        const data:unknown = JSON.parse(text)
        if (!isBookData(data) || typeof data.op !== 'string' || data.op === 'print') return fail()
        const input = pairInput(data.op,data)
        return input ? result(await call(data.op,input)) : fail()
    }
    if (content !== 'multipart/form-data') return fail()
    const form = await request.formData()
    const file = form.get('file')
    const input = pairInput('print', JSON.parse(String(form.get('input'))))
    if (!input || !(file instanceof File) || !file.size || file.size > partBytes) return fail()
    const staged = await call('stage',input)
    if (!staged.ok) return result(staged)
    if (staged.saved) return result({ok:true})
    if (typeof staged.path !== 'string') return fail(503)
    const photo = await convertPhoto(Buffer.from(await file.arrayBuffer())).catch(()=>null)
    if (!photo) return fail()
    const {error} = await photoBucket().upload(staged.path, photo,
        {contentType:'image/webp',cacheControl:'0',upsert:false})
    // A retry can see the previous immutable upload. Only the validated staged object may link.
    const linked = await call('print',input)
    return error && !linked.ok && linked.error==='invalid' ? fail(503) : result(linked)
}

async function handle(request:Request) {
    try { return await api(request) }
    catch(error) { return fail(error instanceof SyntaxError ? 400 : 503) }
}
export {handle as GET,handle as POST}
