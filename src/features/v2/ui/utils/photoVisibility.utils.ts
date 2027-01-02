import type { Photo } from '../../types'

export interface PhotoDraft {
    mine?:boolean
    id:string
    src:string
    thumb?:string
    file?:File
    capturedOn?:string
    included:boolean
}

export const visibilityLabel = (included:boolean) => included?'공유에 포함':'둘만 보기'

// Uploads and removals change the list during editing. Only compare retained IDs.
export function consentChanged(initial:Photo[] = [], latest:Photo[] = []) {
    const before = photoConsents(initial)
    return latest.some(photo => photo.mine && Object.hasOwn(before,photo.id) &&
        before[photo.id] !== (photo.shareIncluded === true))
}

export const photoConsents = (photos:Photo[], draft:Record<string,boolean> = {}): Record<string,boolean> =>
    Object.fromEntries(photos.filter(photo=>photo.mine).map(photo=>[photo.id, draft[photo.id] ?? (photo.shareIncluded===true)]))

// The old content category never grants sharing consent.
export const setVisibility = (items:PhotoDraft[],id:string,included:boolean) =>
    items.map(item=>item.id===id?{...item,included}:item)
