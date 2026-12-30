export interface DiscoverHeaderProps {
    mine?: boolean
    bookmarks?: boolean
    text?: string
    query?: (text:string)=>void
    show?: (dialog:'friends'|'filter'|'saved')=>void
    filterCount?: number
}
