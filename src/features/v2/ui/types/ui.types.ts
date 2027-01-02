import type { Action, Category, Hit, Input, Kind, Place, Result } from '../../types'

export interface Api {
    demand?: ReturnType<typeof import('../utils/locationDemand').locationDemand>
    list?: (kind: Kind, signal: AbortSignal, delta?: PlaceDelta) => AsyncGenerator<Result>
    push?: Pick<typeof import('../../pushClient'), 'getPushState' | 'savePushSettings' | 'markPushRead' | 'openPush' | 'viewAnniversary'>
    subscribe?: typeof import('../utils/journalBroadcast').subscribeJournal
    run: (action: Action, input?: Input) => Promise<Result>
    search: (query: string, page?: number) => Promise<Result>
    addresses?: (query:string,region:string)=>Promise<Result>
    reverse?: (pin:import('../../types').Pin)=>Promise<Result>
    locate: (input: {address:string}) => Promise<Result>
    upload: (data: FormData) => Promise<Result>
    logout: () => Promise<void>
    photo?: (path:string, thumb?:boolean) => string
}
export type Tab = 'home' | 'wish' | 'discover' | 'map' | 'me'
export type PendingPhoto = {id:string;file:File;included:boolean;cover:boolean;capturedOn?:string}
export type Purpose = Exclude<Kind, 'legacy'>
export interface Entry {
    journalPath?: string
    push?: import('./push.types').PushDestination
    wardrobe?: boolean
    room?: boolean
    tab?: Tab
    add?: boolean
    id?: string
    write?: boolean
}
export type PlaceDelta = { ids: string[]; base: Result; onGap?: () => void }
export type ChangeSet = { from: number; ids: string[]; epoch: number }
export interface Session {
    detailRecovery?: number
    recoverDetail?: () => void
    push?: ReturnType<typeof import('../hooks/useJournalPush').useJournalPush>
    commits?: ReturnType<typeof import('../utils/journalCommit').journalCommit>
    api: Api
    state: Result
    busy: boolean
    revision: number
    blockingRevision?: number
    updates?: { visited:number; candidate:number; all:number; details:Map<string,number>
        local?: { visited?:number; candidate?:number; id:string; stamp:number }
        patches?: Partial<Record<Purpose,ChangeSet>> }
    refresh: () => void
    save: (action: Action | 'upload', input: Input, file?: File, background?:boolean) => Promise<Result>
    check: (result: Result) => Result
}
export interface Picked {
    name: string
    address: string
    category: Category
    hit?: Hit
}
export type Sheet = 'venueBookmarks' | 'pair' | 'couple' | 'add' | 'monthly' | 'taste' | 'sharing' | 'sharedPosts' | 'candidate' | 'visited' | 'profile' | 'disconnect' | 'legacy'
    | 'settings' | 'book' | 'legend' | 'theme' | 'push' | 'pushReviews' | 'unreadReviews'
export type Target = { startPanel?:string; id: string; write?: boolean; fromPush?: boolean; done?: boolean; visit?: boolean; visitDraft?: {date:string|null; time:string}; pin?: boolean }
export interface Saved { id: string; kind: Kind }

export interface MapViewProps {
    loading?: boolean
    session: Session
    places: Place[]
    active?: boolean
    home?: boolean
    homeArea?: import('./map.types').HomeArea
    recentRecord?: Place
    walking: boolean
    resetIndex?: number
    focusId?: string
    onOpen: (id:string) => void
    onMap: (id?:string) => void
    onVisit: (id:string) => void
    onPin: (id:string) => void
    onGrowth: () => void
    onAdd: () => void
}

export interface PlaceList {
    interrupted?: boolean
    reload: () => Promise<Place[] | undefined>
    places: Place[]
    pending: boolean
    result?: Result
}

export interface CollectionProps {
    session: Session
    data: PlaceList
    open: (sheet:Sheet) => void
    detail: (target:Target) => void
}

export interface PlaceCardProps {
    session: Session
    place: Place
}

export interface ListFilterButtonProps {
    view?:boolean
    ref?:import('react').Ref<HTMLButtonElement>
    label:string
    accessibleName?:string
    open:boolean
    active:boolean
    pressed?:boolean
    onOpen?:()=>void
}

export interface PickProps extends CollectionProps {
    memories?: Place[]; visible?: boolean
    batch?: import('./push.types').PushDestination
    saved: (id:string) => void
}

export interface PickRowProps extends PlaceCardProps {
    first?: boolean
    expanded:boolean
    disabled:boolean
    reveal:boolean
    onRevealed:()=>void
    select:()=>void
    more:()=>void
    visit:()=>void
    toggle:()=>void
}

export interface PickSheetProps extends PlaceCardProps {
    initial:'menu'|'visit'
    close:()=>void
    saved:()=>void
    visited:()=>void
}

export interface NotebookProps {
    inRoom?:boolean
    session:Session
    places: Place[]
    sheet?: Sheet
    open: (sheet?:Sheet) => void
    walking: boolean
    setWalking: (value:boolean) => void
    onMap: () => void
    onDue: () => void
}
