import { Heart, Star } from 'lucide-react'
import type { RatingDisplayProps } from './types/ratingDisplay.types'

export function RatingDisplay({score,size,icon='heart',filled=false,wrapScore=false}:RatingDisplayProps) {
    const Icon = icon==='heart' ? Heart : Star
    const text = score.toFixed(1)
    return <><Icon size={size} aria-hidden fill={filled?'currentColor':'none'}/>{wrapScore?<span>{text}</span>:text}</>
}
