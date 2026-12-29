import type { PendingPhoto, Session } from '../types/ui.types'
import { message, unavailable } from './journal.utils'
import { preparePhoto } from './photo.utils'
import { readCaptureDate } from './photoDate.utils'

export const MAX_REGISTRATION_PHOTOS = 10
const PHOTO_LIMIT_NOTICE = '사진은 10장까지 추가할 수 있어요.'

export async function prepareRegistrationPhotos(
    files: File[], existingCount: number, signal?: AbortSignal
) {
    const added: PendingPhoto[] = []
    const errors = new Set<string>()
    for (const source of files) {
        if (signal?.aborted) break
        if (existingCount + added.length >= MAX_REGISTRATION_PHOTOS) {
            errors.add(PHOTO_LIMIT_NOTICE)
            break
        }
        try {
            const result = await preparePhoto(source)
            if (signal?.aborted) break
            if ('error' in result) {
                errors.add(result.error)
                continue
            }
            // Resizing can strip the capture date. Read it from the selected original.
            const capturedOn = await readCaptureDate(source)
            if (signal?.aborted) break
            added.push({
                id: crypto.randomUUID(), file: result.file, capturedOn,
                included: false, cover: false,
            })
        } catch {
            errors.add('사진을 열지 못했어요. 다른 사진을 골라 주세요.')
        }
    }
    return { added, error: [...errors].join(' ') }
}

// Each successful upload is committed independently of the next one.
export async function uploadRegistrationPhotos(
    session: Session, id: string, items: PendingPhoto[]
): Promise<{remaining: PendingPhoto[]; error?: string}> {
    if (items.length > MAX_REGISTRATION_PHOTOS) {
        return { remaining: items, error: PHOTO_LIMIT_NOTICE }
    }
    for (const [index, { file, capturedOn }] of items.entries()) {
        try {
            const result = await session.save('upload', { id, capturedOn }, file)
            if (!result.ok) return { remaining: items.slice(index), error: message(result) }
        } catch {
            return { remaining: items.slice(index), error: message(unavailable()) }
        }
    }
    return { remaining: [] }
}
