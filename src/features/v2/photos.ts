import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { gateway, failure, isId } from './gateway'
import { convertPhoto } from './image'
import { maxPhotoBytes, partBytes, type Result } from './types'

export const photoBucket = () =>
    createAdminSupabaseClient().storage.from('review-photos')

export async function savePart(data: FormData, part: number, parts: number): Promise<Result> {
    const id = data.get('id')
    const requestId = data.get('requestId')
    const file = data.get('file')
    if (!isId(id) || !isId(requestId) ||
        !Number.isInteger(parts) || parts < 1 || parts > Math.ceil(maxPhotoBytes / partBytes) ||
        !Number.isInteger(part) || part < 0 || part >= parts ||
        !(file instanceof File) || file.size <= 0 || file.size > partBytes ||
        (part < parts - 1 && file.size !== partBytes) ||
        part * partBytes + file.size > maxPhotoBytes) return failure('invalid_photo')

    const db = await gateway()
    if (!db) return failure('unauthorized')
    const receipt = await db.call('receipt', { requestId })
    if (!receipt.ok || receipt.result) return receipt.result ?? receipt

    // Register paths before the first write. Only the database can decide
    // whether a timed-out write was linked and must be kept.
    const path = 'v2/' + db.uid + '/' + requestId + '.webp'
    const staged = await db.call('stagePhoto', { id, path, requestId, parts: parts - 1 })
    if (!staged.ok) return staged
    const storage = photoBucket()
    if (part < parts - 1) {
        const { error } = await storage.upload(path + '.' + part, file, {
            upsert: true, contentType: 'application/octet-stream', cacheControl: '0',
        })
        return error ? failure() : { ok: true }
    }

    const chunks: Buffer[] = []
    for (let i = 0; i < part; i++) {
        const chunk = await storage.download(path + '.' + i)
        if (!chunk.data || chunk.data.size !== partBytes) return failure('missing_file')
        chunks.push(Buffer.from(await chunk.data.arrayBuffer()))
    }
    chunks.push(Buffer.from(await file.arrayBuffer()))
    const photo = await convertPhoto(Buffer.concat(chunks)).catch(() => null)
    if (!photo) return failure('invalid_photo')
    const { error } = await storage.upload(path, photo, {
        contentType: 'image/webp', cacheControl: '0', upsert: false,
    })
    // A previous attempt can have stored the object before the link failed.
    // addPhoto checks the staged path and storage.objects in one transaction.
    const result = await db.call('addPhoto', { id, path, requestId })
    return error && result.error === 'missing_file' ? failure() : result
}
