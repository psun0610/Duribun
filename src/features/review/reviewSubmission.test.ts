import { readFileSync } from 'fs'
import path from 'path'

import { describe, expect, it } from 'vitest'

import { photoConsents } from '../v2/ui/utils/photoVisibility.utils'
import { writerRequirements, writerRubric } from '../v2/ui/utils/writer.utils'
import { REVIEW_RATING_OPTIONS } from './const/reviewSubmission.const'

const initialSchemaSql = readFileSync(
    path.resolve(
        process.cwd(),
        'supabase/migrations/20260525000000_initial_schema.sql'
    ),
    'utf8'
)
describe('review submission', () => {
    it('requires the private review photos bucket and storage policy', () => {
        expect(initialSchemaSql).toContain(
            "values ('review-photos', 'review-photos', false)"
        )
        expect(initialSchemaSql).toContain(
            'create policy "review photo objects select visible"'
        )
        expect(initialSchemaSql).toContain("bucket_id = 'review-photos'")
    })

    it('keeps one review per couple place and author', () => {
        expect(initialSchemaSql).toContain(
            'unique (couple_place_id, author_id)'
        )
        expect(initialSchemaSql).toContain(
            'constraint rating_range check (rating >= 0.5 and rating <= 5)'
        )
    })

    it('stores extensible rating metrics separately from representative review rating', () => {
        expect(initialSchemaSql).toContain('create table public.review_ratings')
        expect(initialSchemaSql).toContain('rating_key text not null')
        expect(initialSchemaSql).toContain('rating_label text not null')
        expect(initialSchemaSql).toContain('score numeric(2, 1) not null')
        expect(initialSchemaSql).toContain(
            'primary key (review_id, rating_key)'
        )
        expect(initialSchemaSql).toContain(
            'constraint review_rating_score_range check'
        )
        expect(initialSchemaSql).toContain('score * 2 = round(score * 2)')
    })

    it('restores detailed ratings by label without mixing categories', () => {
        const drafts = { cafe: { scores: { '커피맛': 4.5 }, selected: [] } }
        const cafe = writerRubric('cafe', drafts, [])
        expect(cafe?.metrics.map(metric => metric.label)).toEqual(
            REVIEW_RATING_OPTIONS.cafe.map(option => option.label)
        )
        expect(cafe?.metrics).toContainEqual({ label: '커피맛', score: 4.5 })
        expect(writerRubric('restaurant', drafts, [])?.metrics.every(metric => metric.score === 0)).toBe(true)
    })

    it('counts missing scores and measures the comment in Unicode code points', () => {
        const result = writerRequirements([{score: 4.5}, {score: 0}], [], '가'.repeat(299) + '🍓')
        expect(result.missing).toBe(1)
        expect(result.count).toBe(300)
    })

    it('keeps new photos private and only submits consent for the author’s photos', () => {
        const photos = [
            {id: 'new', path: 'a', mine: true},
            {id: 'saved', path: 'b', mine: true, shareIncluded: true},
            {id: 'partner', path: 'c', mine: false},
        ]
        expect(photoConsents(photos)).toEqual({new: false, saved: true})
        expect(photoConsents(photos, {new: true, saved: false, partner: true})).toEqual({new: true, saved: false})
    })
})
