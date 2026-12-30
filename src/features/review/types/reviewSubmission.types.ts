import type { Database } from '@/types/database'

export type ReviewCategory = Database['public']['Enums']['place_category']

export interface ReviewTargetPlace {
    category: ReviewCategory
    couplePlaceId: string
    name: string
}

export interface ReviewTagOption {
    label: string
    value: string
}

export interface ReviewRatingOption {
    key: string
    label: string
}
