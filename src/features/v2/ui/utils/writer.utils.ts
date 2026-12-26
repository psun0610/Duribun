import { REVIEW_RATING_OPTIONS, REVIEW_TAG_OPTIONS } from '@/features/review/const/reviewSubmission.const'
import type { Category, Place, Tag } from '../../types'

type RubricDraft = { scores: Record<string,number>; selected: string[] }
type RubricDrafts = Partial<Record<Category,RubricDraft>>

export const initialRubrics = ({category,myReview}: Pick<Place,'category'|'myReview'>): RubricDrafts =>
    category==='pending' || !myReview ? {} : {
        [category]: {
            scores:Object.fromEntries(myReview.metrics.map(m=>[m.label,m.score])),
            selected:myReview.tagIds,
        },
    }

// Separate even shared labels (e.g. 만족도). Returning to a previous rubric
// restores its own draft. Comments and photo edits belong to the whole visit.
export const updateRubric = (drafts:RubricDrafts,category:Category,change:Partial<RubricDraft>):RubricDrafts =>
    ({...drafts,[category]:{scores:{},selected:[],...drafts[category],...change}})

// A confirmed server rubric takes precedence over a stale local suggestion.
export const writerCategory = (place: Pick<Place,'category'|'autoCategory'|'myRated'|'partnerRated'|'myReview'>,
    choice: Place['category']) => {
    const canChoose = (place.autoCategory || place.category==='pending') && !place.myReview && !place.myRated && !place.partnerRated
    return {canChoose,category:canChoose ? choice : place.category}
}

export const COMMENT_LIMIT = 300

export const writerRequirements = (metrics:{score:number}[], selected:string[], comment:string) => {
    const missing = metrics.filter(metric=>!metric.score).length
    const count = Array.from(comment).length
    const todo = [
        missing && ['별점 '+missing+'개','metrics'],
        !selected.length && ['좋았던 점','tags'],
        (!comment.trim() || count>COMMENT_LIMIT) && ['후기','line'],
    ].filter((pair):pair is string[]=>Array.isArray(pair))
    return {missing,count,todo}
}

export const writerRubric = (category:Place['category'],drafts:RubricDrafts,tags:Tag[]) => {
    if (category==='pending') return null
    const {scores,selected}:RubricDraft = drafts[category] ?? {scores:{},selected:[]}
    const metrics = REVIEW_RATING_OPTIONS[category].map(({label})=>({label,score:scores[label]??0}))
    const preferred = REVIEW_TAG_OPTIONS[category].map(t=>t.label)
    const available = tags.filter(t=>t.category==null || t.category===category)
    const choices = available.some(t=>preferred.includes(t.label))
        ? available.filter(t=>preferred.includes(t.label)||selected.includes(t.id))
        : available
    return {category,metrics,choices,selected:selected.filter(id=>choices.some(t=>t.id===id))}
}
