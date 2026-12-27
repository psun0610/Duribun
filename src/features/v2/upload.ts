import { uploadPart } from './actions'
import { maxPhotoBytes, partBytes, type Result } from './types'

export async function uploadV2(data: FormData): Promise<Result> {
    const file = data.get('file')
    if (!(file instanceof File) || !file.size || file.size > maxPhotoBytes) {
        return { ok: false, error: 'invalid_photo' }
    }
    const parts = Math.ceil(file.size / partBytes)
    const capturedOn = data.get('capturedOn')
    try {
        for (let part = 0; part < parts; part++) {
            const body = new FormData()
            body.set('file', file.slice(part * partBytes, (part + 1) * partBytes))
            body.set('id', String(data.get('id')))
            body.set('requestId', String(data.get('requestId')))
            if (capturedOn !== null) body.set('capturedOn', capturedOn)
            const result = await uploadPart(body, part, parts)
            if (!result.ok || part === parts - 1) return result
        }
    } catch {
        // A retry keeps the original request id and checks for a committed photo first.
    }
    return { ok: false, error: 'unavailable' }
}
