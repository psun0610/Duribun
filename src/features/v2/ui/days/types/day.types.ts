import type { Place, Photo } from '../../../types'
import type { DayInput, DayNote, DayStatus, Notes } from '../../../days/days.types'
import type { CollectionProps, Session, Target } from '../../types/ui.types'

export interface DayNotes {
    notes: Notes
    loading: boolean
    failed: boolean
    reload: () => void
    save: (data: DayInput) => Promise<DayStatus>
}

export interface DiaryProps extends CollectionProps {
    scope?: Place[]
    chooseArea?: (name:string)=>void
    editDate?:string
    addOnDate: (date:string) => void
    search: boolean
    closeSearch: () => void
    due: boolean
    setDue: (next:boolean) => void
    externalDate?: string
    clearDate: () => void
    dayNotes: DayNotes
}

export type Mode = '지역별' | '날짜별' | '장소별' | '갤러리' | '북마크'
export type GalleryItem = DayPhoto | { id:string; visit:Place; path:null; cover?:false }

export interface DayPhoto extends Photo {
    visit: Place
}

export interface Day {
    id: string
    date: string
    items: Place[]
    photos: DayPhoto[]
    note?: DayNote
    size: number
}

export interface DayCardProps {
    day: Day
    session: Session
}

export interface DayDetailProps extends DayCardProps {
    startEditing?:boolean
    detail: (target:Target) => void
    close: () => void
    addOnDate: (date:string) => void
    dayNotes: DayNotes
    reload: () => Promise<Place[]|undefined>
}

export interface DayEditProps extends DayCardProps {
    dayNotes: DayNotes
    close: () => void
    reload: () => Promise<Place[]|undefined>
}
