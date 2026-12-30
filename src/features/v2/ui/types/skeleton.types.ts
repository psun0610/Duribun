export type PageVariant = 'detail' | 'reviewFields' | 'receipt' | 'wardrobe' | 'room' |
    'register' | 'notebook' | 'guide' | 'writer' | 'day' | 'dayEdit' | 'photoSettings' |
    'monthly' | 'taste' | 'friends' | 'sharing' | 'push' | 'deck'

export interface SkeletonProps {
    variant: 'album' | 'list' | 'deck' | 'results' | 'cover' | 'map' | 'location' |
        'recordBody' | 'receipt' | 'image' | 'action' | 'rankingList' |
        'footprints' | 'pickRows' | 'pickPhotos' | 'couple' | 'friendList'
    label?: string
}
