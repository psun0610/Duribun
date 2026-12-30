import type { Recommendation } from '../../types'

export interface QuickRatingProps {
    score?: number
    change?: (score:number)=>void
}

export interface RecommendationPickerProps {
    value?: Recommendation|null
    change?: (value:Recommendation|null)=>void
}

export interface ReviewStarsProps extends QuickRatingProps {
    label: string
    score: number
}

export interface ReviewCommentProps {
    value: string
    count: number
    change?: (text:string)=>void
}
