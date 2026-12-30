import { Meh, ThumbsDown, ThumbsUp } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { QuickRatingProps, RecommendationPickerProps } from './types/reviewFields.types'
import { ReviewStars } from './ReviewStars'
import w from './Writer.module.scss'

export function QuickRating({score=0,change}:QuickRatingProps) {
    return <div className={w.quick}>
        <ReviewStars label="간편 별점" score={score} change={change}/>
    </div>
}

const choices = [['yes','추천',ThumbsUp],['neutral','보통',Meh],['no','비추천',ThumbsDown]] as const

export function RecommendationPicker({value=null,change}:RecommendationPickerProps) {
    const question = '다른 커플들에게 추천하고 싶나요?'
    return <>
        <h3>{question}</h3>
        <SegmentedControl variant="neutral" ariaLabel={question} value={value} disabled={!change}
            onChange={next=>change?.(next===value?null:next)}
            options={choices.map(([value,label,Icon])=>({value,label,icon:<Icon aria-hidden size={17}/>}))}/>
    </>
}
