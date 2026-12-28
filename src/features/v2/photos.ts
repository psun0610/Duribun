import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { gateway, failure, isId } from './gateway'
import { convertPhoto, loadPhotoCodec } from './image'
import { expectsThumbnail } from './photoRequest'
import { recordUsage } from './usage'
import { maxPhotoBytes, partBytes, type Result } from './types'

export const photoBucket = () =>
    createAdminSupabaseClient().storage.from('review-photos')

// Only the canonical, staged v2 original owns a derivative. Legacy objects
// and temporary upload parts never produce a thumbnail path.
export const thumbnailPrefix = 'thumbs-384/'
export function thumbnailPath(path: string) {
    const match = /^v2\/([^/]+)\/([^/]+)\.webp$/.exec(path)
    if (match && isId(match[1]) && isId(match[2]) && expectsThumbnail(match[2])) return thumbnailPrefix + path
}

async function readThumbnail(storage: ReturnType<typeof photoBucket>, path: string) {
    const {data, error} = await storage.download(path)
    if (data) recordUsage('storage',data.size)
    if (error || !data || data.size < 20 || data.size > maxPhotoBytes) return
    const bytes = Buffer.from(await data.arrayBuffer())
    // Reject truncated or non-WebP objects without decoding every thumbnail.
    if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.readUInt32LE(4) + 8 === bytes.length &&
        bytes.toString('ascii', 8, 12) === 'WEBP') return bytes
}

export async function downloadPhoto(path: string, thumb: boolean) {
    const storage = photoBucket()
    const small = thumb && thumbnailPath(path)
    if (small) {
        const cached = await readThumbnail(storage, small).catch(() => undefined)
        if (cached) return cached
    }
    // A private thumbnail hit and a v2 original need no native image codec.
    // Only overlap its first load with a download we know must be re-encoded.
    const convert = thumb || !path.startsWith('v2/')
    const [{data, error}, codec] = await Promise.all([
        storage.download(path),
        convert ? loadPhotoCodec() : undefined,
    ])
    if (data) recordUsage('storage',data.size)
    if (error || !data) return
    const bytes = Buffer.from(await data.arrayBuffer())
    return convert ? convertPhoto(bytes, thumb, codec) : bytes
}

export async function savePart(data: FormData, part: number, parts: number): Promise<Result> {
    const id = data.get('id')
    const requestId = data.get('requestId')
    const file = data.get('file')
    const capturedOn = data.get('capturedOn')
    if (capturedOn !== null && (typeof capturedOn !== 'string' ||
        !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(capturedOn) ||
        capturedOn > new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10) ||
        !Number.isFinite(Date.parse(capturedOn)) ||
        !new Date(capturedOn).toISOString().startsWith(capturedOn))) return failure('invalid_photo')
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
        if (chunk.data) recordUsage('storage',chunk.data.size)
        if (!chunk.data || chunk.data.size !== partBytes) return failure('missing_file')
        chunks.push(Buffer.from(await chunk.data.arrayBuffer()))
    }
    chunks.push(Buffer.from(await file.arrayBuffer()))
    const photo = await convertPhoto(Buffer.concat(chunks)).catch(() => null)
    if (!photo) return failure('invalid_photo')
    const options = { contentType: 'image/webp', cacheControl: '0', upsert: false }
    const small = thumbnailPath(path)
    const [{error}, thumbnail] = await Promise.all([
        storage.upload(path, photo, options),
        small ? convertPhoto(photo, true).catch(() => undefined) : undefined,
    ])
    // Only the winner of the immutable original write may add its derivative.
    // Keep it inside the staged lifetime. Failure falls back to resizing on read.
    if (!error && small && thumbnail) {
        await storage.upload(small, thumbnail, options).catch(() => undefined)
    }
    // A previous attempt can have stored the object before the link failed.
    // addPhoto checks the staged path and storage.objects in one transaction.
    const result = await db.call('addPhoto', { id, path, requestId, ...(capturedOn && { capturedOn }) })
    return error && result.error === 'missing_file' ? failure() : result
}
