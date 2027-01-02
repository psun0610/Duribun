export const actions = [
    'state', 'list', 'match', 'detail', 'receipt', 'create', 'join', 'cancelInvite',
    'disconnect', 'restore', 'register', 'interest', 'visit', 'undo', 'deleteVisit', 'review',
    'deleteReview', 'deletePhoto', 'setCover', 'orderPhotos', 'profile', 'updatePlace',
    'pairSettings', 'guide', 'proposePet', 'acceptPet', 'equip', 'snack',
] as const

export type Action = typeof actions[number]
export type Input = Record<string, unknown>
export type Category = 'restaurant' | 'cafe' | 'activity'
export type Kind = 'candidate' | 'visited' | 'legacy'
export type Filter = 'all' | 'mine' | 'partner' | 'both' | 'unrated'
export type Tag = { id: string; label: string; category?: Category | null }
export type Pin = { latitude: number; longitude: number }
export type AddressOption = Pin & {address:string;subtitle?:string;precise:boolean}
export type LocationMatch = Pin & {
    name?: string
    address: string
    category: Category | null
    source: 'address'
}
export type PhotoCategory = 'private' | 'place'
export type Photo = {
    id: string
    path: string
    mine: boolean
    cover?: boolean
    capturedOn?: string | null
    category?: PhotoCategory
    shareIncluded?: boolean
}
export type Recommendation = 'yes' | 'neutral' | 'no'
export type Review = {
    recommendation?: Recommendation | null
    reason?: string | null
    shareComment?: boolean | null
    rating: number
    tagIds: string[]
    comment: string
    edited: boolean
    legacy: boolean
    incomplete: boolean
    metrics: { label: string; score: number }[]
    previousRating?: number | null
}
export type PastVisit = {
    photos?: Photo[]
    version?: number
    optionalRevisit?: boolean
    partnerRated?: boolean
    partnerRating?: number | null
    entries?: {mine:boolean;comment:string;labels:string[];rating:number}[]
    id: string
    date: string | null
    visitTime?: string | null
    thumbnail?: string | null
    memo?: string
    preview?: string
    average?: number | null
    myRating?: number | null
}
export type Place = {
    optionalRevisit?: boolean
    hasPickSource?: boolean
    venueId?: string
    visits?: PastVisit[]
    id: string
    providerId?: string | null
    liveQuery?: string | null
    live?: 'loading' | 'found' | 'missing'
    liveName?: string
    userPlaceName?: string | null
    userRegionCode?: string | null
    visitTime?: string | null
    name: string
    address: string
    category: Category | 'pending'
    autoCategory?: boolean
    categoryDeferred?: boolean | null
    region: string
    latitude?: number | null
    longitude?: number | null
    memo?: string
    preview?: string
    myRating?: number | null
    myReviewAt?: string | null
    partnerReviewAt?: string | null
    partnerPreview?: string
    partnerRating?: number | null
    kind: Kind
    date: string | null
    recordedAt?: string
    mine: boolean
    partner: boolean
    version: number
    myRated: boolean
    partnerRated: boolean
    thumbnail: string | null
    photos?: Photo[]
    myReview?: Review | null
    partnerReview?: Review | null
    average?: number | null
    commonTags?: string[]
    canUndo?: boolean
    fromCandidate?: boolean
}
export type Match = Pick<Place, 'id' | 'version' | 'kind' | 'name' | 'address'> & {
    providerId: string | null
}
export type Hit = {
    latitude?: number
    longitude?: number
    name: string
    address: string
    category: Category | null
    providerId: string
    providerUrl: string
    categoryHint: string
    roadAddress: string
    token: string
}
type Partner = { birthMonthDay?: string | null; displayName: string; avatarUrl: string | null }
export type PetSpecies = 'dog' | 'cat' | 'hamster' | 'bear' | 'mochi'
export type PairState = {
    reviewStyle?: import('../profile/preferences').ReviewStyle
    birthDays?: {self:string|null; partner:string|null}
    ready: boolean
    startedOn: string | null
    guide: 'new' | 'done' | 'skipped'
    revision: number
    pet: { species: PetSpecies; name: string; mine: boolean; accepted: boolean } | null
}
export const petReactions = ['heart', 'wiggle', 'spin'] as const
export type PetReaction = typeof petReactions[number]
export const roomItems = [
    'pudding', 'crown', 'whiskers', 'rice',
    'backpack', 'camera', 'trailPack', 'filmCamera', 'starPack', 'peachCamera', 'sunglasses',
] as const
export const careActions = ['cookie', 'milk', 'pet', 'sleep', 'wake', 'play', 'catch', 'gift'] as const
export type Care = {
    actor: 0 | 1
    date: number
    kind: 'cookie' | 'milk' | null
    day: {
        cookie: 0 | 1 | null
        milk: boolean
        shared?: {cookie:boolean; catch:boolean}
        special: boolean[]
        events: { actor: 0 | 1; kind: string }[]
    }
}
export type RaisedPet = { species: PetSpecies; name: string; configured: boolean }
export type Growth = {
    seat?: 0 | 1
    sharedXp?: number
    pet?: RaisedPet
    partner?: { pet:RaisedPet; xp:number; item: Growth['item']; pose:Growth['pose']; reaction: PetReaction }
    xp: number
    cherry: boolean
    item: 'none' | 'cherry' | 'clover' | 'sticker' | 'tiara' | typeof roomItems[number]
    care?: Care
    asleep?: boolean
    gifts?: string[]
    outfitVersion?: number
    milkDays?: number
    visitsForRice?: number
    pose: 'none' | 'wave' | 'special'
    reaction?: PetReaction
    revision: number
    snack: boolean
    weekly: { visits: number; registered: boolean; reviewed: boolean; snacked: boolean }
    recent: { kind: string; xp: number; week: string }[]
}
export type Result = {
    revision?: number
    growth?: Growth
    pair?: PairState
    ok: boolean
    error?: string
    status?: 'none' | 'waiting' | 'active' | 'locked' | 'deleting'
    coupleId?: string
    name?: string
    code?: string
    self?: Partner & { id: string; email: string }
    partner?: Partner
    providerAvatar?: string
    requestedAt?: string
    deleteAfter?: string
    now?: string
    canCancelInvite?: boolean
    items?: Place[]
    lookupIds?: string[]
    order?: string[]
    versions?: number[]
    total?: number
    counts?: Record<Kind, number>
    hasMore?: boolean
    regions?: string[]
    place?: Place
    tags?: Tag[]
    id?: string
    photoId?: string
    kind?: Kind
    matches?: Match[]
    hits?: Hit[]
    nextPage?: number
    addresses?: AddressOption[]
    location?: LocationMatch
    result?: Result
}

export const photoUrl = (path: string, thumb = false) =>
    '/api/photo?path=' + encodeURIComponent(path) + (thumb ? '&thumb=1' : '')

export const maxPhotoBytes = 10 * 1024 * 1024
export const partBytes = 3 * 1024 * 1024
