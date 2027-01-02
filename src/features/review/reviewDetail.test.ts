import { readFileSync } from 'fs'
import path from 'path'

import { describe, expect, it } from 'vitest'

const appDataSource = readFileSync(
    path.resolve(process.cwd(), 'src/app/app/getProtectedAppData.ts'),
    'utf8'
)
const couplePlaceAppSource = readFileSync(
    path.resolve(
        process.cwd(),
        'src/features/place/components/CouplePlaceApp/CouplePlaceApp.tsx'
    ),
    'utf8'
)
const reviewActionsSource = readFileSync(
    path.resolve(process.cwd(), 'src/features/review/actions.ts'),
    'utf8'
)
const reviewDetailPanelSource = readFileSync(path.resolve(process.cwd(), 'src/features/v2/ui/Detail.tsx'), 'utf8')
const visitHistorySource = readFileSync(path.resolve(process.cwd(), 'src/features/v2/ui/VisitHistory.tsx'), 'utf8')
const reviewsSource = readFileSync(path.resolve(process.cwd(), 'src/features/v2/ui/Reviews.tsx'), 'utf8')
const registeredPlaceCardsSource = readFileSync(
    path.resolve(
        process.cwd(),
        'src/features/place/components/CouplePlaceApp/components/RegisteredPlaceCards.tsx'
    ),
    'utf8'
)
const reviewDetailPageSource = readFileSync(
    path.resolve(
        process.cwd(),
        'src/app/app/places/[couplePlaceId]/review/page.tsx'
    ),
    'utf8'
)
const reviewWriterPageSource = readFileSync(
    path.resolve(
        process.cwd(),
        'src/app/app/places/[couplePlaceId]/review/new/page.tsx'
    ),
    'utf8'
)
const reviewStatusCopySource = readFileSync(
    path.resolve(
        process.cwd(),
        'src/features/review/const/reviewStatus.const.ts'
    ),
    'utf8'
)
const couplePlaceAppCopySource = readFileSync(
    path.resolve(
        process.cwd(),
        'src/features/place/components/CouplePlaceApp/const/couplePlaceApp.const.ts'
    ),
    'utf8'
)

describe('review detail', () => {
    it('loads review detail data for protected couple places', () => {
        expect(appDataSource).toContain('getCouplePlaceReviewDetailsMap')
        expect(appDataSource).toContain('reviewDetailsByPlaceId')
        expect(reviewDetailPageSource).toContain('ProductionJournal id={(await params).couplePlaceId}')
        expect(reviewDetailPageSource).not.toContain('getProtectedAppData')
    })

    it('opens a private detail panel with review state copy', () => {
        expect(couplePlaceAppSource).toContain('BottomNavigation')
        expect(couplePlaceAppSource).toContain('AppHeader')
        expect(registeredPlaceCardsSource).toContain(
            'getReviewDetailTargetPlace'
        )
        expect(reviewDetailPanelSource).toContain("import { History } from './VisitHistory'")
        expect(reviewDetailPanelSource).toContain('<History album={album}')
        expect(visitHistorySource).toContain('<ReviewScore')
        expect(visitHistorySource).toContain('!record.optionalRevisit && record.partnerRated && !filled')
        expect(visitHistorySource).toContain('비공개 별점과 후기')
    })

    it('keeps the partner review hidden until both people have rated the visit', () => {
        expect(reviewsSource).toContain('place.myRated && place.partnerRated && mine && other')
        expect(reviewsSource).toContain('open && other && card(partner,other,false)')
    })

    it('keeps every review status label distinct and defined in one place', () => {
        expect(couplePlaceAppCopySource).not.toContain('REVIEW_STATUS_LABEL')
        expect(registeredPlaceCardsSource).toContain('REVIEW_STATUS_BADGE')

        const badgeBlock = reviewStatusCopySource
            .split('REVIEW_STATUS_BADGE')[1]
            .split('}')[0]
        const badgeLabels = [...badgeBlock.matchAll(/'([^']+)',/g)].map(
            match => match[1]
        )

        expect(badgeLabels).toHaveLength(4)
        expect(new Set(badgeLabels).size).toBe(4)
    })

    it('shows private one-line reviews, rating metrics, tags, and photos only inside the couple space', () => {
        expect(reviewsSource).toContain('review.comment')
        expect(reviewsSource).toContain('scoreRows(')
        expect(reviewDetailPanelSource).toContain('<PhotoCarousel')
        for (const table of ['review_ratings', 'review_tags', 'review_photos']) {
            expect(reviewActionsSource).toContain(table)
        }
    })

    it('only displays the couple average when both reviews are available', () => {
        expect(reviewsSource).toContain('open && place.average!=null')
    })

    it('shows review status as a dot on the photo, not a badge below', () => {
        // 목록에서는 뱃지 대신 사진 위 색점 하나만 씁니다. docs/design-system.md 참고
        expect(registeredPlaceCardsSource).toContain('StatusDot')
        expect(registeredPlaceCardsSource).toContain("status === 'complete'")
        expect(registeredPlaceCardsSource).not.toContain('<Badge')
    })

    it('keeps the list card to a title row and review tags only', () => {
        expect(registeredPlaceCardsSource).toContain('cardTitleRow')
        expect(registeredPlaceCardsSource).toContain('getRegisteredPlaceTags')
        // 공개 여부와 다녀온 날짜는 목록에 표시하지 않습니다.
        expect(registeredPlaceCardsSource).not.toContain(
            'COUPLE_PLACE_APP_COPY.public'
        )
        expect(registeredPlaceCardsSource).not.toContain('visitDate')
        expect(registeredPlaceCardsSource).not.toContain('CATEGORY_LABEL')
    })

    it('routes unrevised registered places to the review writer', () => {
        expect(reviewWriterPageSource).toContain('ProductionJournal id={(await params).couplePlaceId} write')
        expect(reviewWriterPageSource).not.toContain('getProtectedAppData')
        expect(registeredPlaceCardsSource).toContain('getReviewTargetPlace')
        expect(registeredPlaceCardsSource).toContain(
            "status === 'none' || status === 'partner-waiting'"
        )
    })

    it('closes through the shared sheet only after the exit animation', () => {
        const dismiss = readFileSync(path.resolve(process.cwd(), 'src/components/ui/BottomSheet/useModalDismiss.ts'), 'utf8')
        expect(reviewDetailPanelSource).toContain('<BottomSheet')
        expect(reviewDetailPanelSource).toContain('close={close}')
        expect(dismiss).toMatch(/animation\.addEventListener\('finish'[\s\S]*?animation !== exit\.current[\s\S]*?complete\(\)/)
        expect(dismiss).toContain('node.dataset.closing')
    })
})
