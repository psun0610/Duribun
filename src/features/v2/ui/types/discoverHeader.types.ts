export interface DiscoverHeaderProps {
    mine?: boolean
    text?: string
    query?: (text:string)=>void
    show?: (dialog:'friends'|'filter')=>void
    filterCount?: number
}
