import type { Photo } from '../../types'

export interface PhotoDraft {
    id:string
    src:string
    thumb?:string
    file?:File
    included:boolean
}

export const visibilityLabel = (included:boolean) => included?'공유에 포함':'둘만 보기'

export const photoConsents = (photos:Photo[], draft:Record<string,boolean> = {}): Record<string,boolean> =>
    Object.fromEntries(photos.filter(photo=>photo.mine).map(photo=>[photo.id, draft[photo.id] ?? (photo.shareIncluded===true)]))

// The old content category never grants sharing consent.
export const setVisibility = (items:PhotoDraft[],id:string,included:boolean) =>
    items.map(item=>item.id===id?{...item,included}:item)
