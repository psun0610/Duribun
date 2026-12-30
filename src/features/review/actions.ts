'use server'

import { createServerSupabaseClient } from '@/lib/supabase/server'

import type {
    CouplePlaceReviewDetail,
    ReviewDetailItem,
    ReviewDetailPhoto,
    ReviewRatingDetail,
    ReviewStatus,
} from './types/reviewDetail.types'

const resolveReviewStatus = (
    reviewRows: Array<{ authorId: string }>,
    currentUserId: string
): ReviewStatus => {
    if (reviewRows.length === 0) {
        return 'none'
    }

    if (reviewRows.length === 1) {
        return reviewRows[0].authorId === currentUserId
            ? 'waiting-partner'
            : 'partner-waiting'
    }

    return 'complete'
}

export const getCouplePlaceReviewDetailsMap = async (
    couplePlaceIds: string[],
    currentUserId: string
): Promise<Record<string, CouplePlaceReviewDetail>> => {
    if (couplePlaceIds.length === 0) {
        return {}
    }

    const supabase = await createServerSupabaseClient()
    const { data: reviewRows, error: reviewError } = await supabase
        .from('reviews')
        .select('id, author_id, couple_place_id, one_line_review, rating')
        .in('couple_place_id', couplePlaceIds)

    if (reviewError || !reviewRows) {
        console.error('Failed to load couple place review details', {
            code: reviewError?.code,
            message: reviewError?.message,
        })

        return {}
    }

    const reviewIds = reviewRows.map(reviewRow => reviewRow.id)

    const [tagResult, photoResult, ratingResult] = await Promise.all([
        reviewIds.length > 0
            ? supabase
                  .from('review_tags')
                  .select('review_id, tags(label, sort_order)')
                  .in('review_id', reviewIds)
            : Promise.resolve({ data: [], error: null }),
        reviewIds.length > 0
            ? supabase
                  .from('review_photos')
                  .select('review_id, kind, storage_path')
                  .in('review_id', reviewIds)
            : Promise.resolve({ data: [], error: null }),
        reviewIds.length > 0
            ? supabase
                  .from('review_ratings')
                  .select('review_id, rating_key, rating_label, score')
                  .in('review_id', reviewIds)
            : Promise.resolve({ data: [], error: null }),
    ])

    if (tagResult.error) {
        console.error('Failed to load review tags', {
            code: tagResult.error.code,
            message: tagResult.error.message,
        })
    }

    if (photoResult.error) {
        console.error('Failed to load review photos', {
            code: photoResult.error.code,
            message: photoResult.error.message,
        })
    }

    if (ratingResult.error) {
        console.error('Failed to load review ratings', {
            code: ratingResult.error.code,
            message: ratingResult.error.message,
        })
    }

    const tagsByReviewId = new Map<
        string,
        Array<{ label: string; sort_order: number }>
    >()

    for (const tagRow of tagResult.data ?? []) {
        const reviewId = tagRow.review_id as string
        const tag = tagRow.tags as {
            label?: string
            sort_order?: number
        } | null

        if (!tag?.label) {
            continue
        }

        const nextTags = tagsByReviewId.get(reviewId) ?? []
        nextTags.push({
            label: tag.label,
            sort_order: tag.sort_order ?? 0,
        })
        tagsByReviewId.set(reviewId, nextTags)
    }

    const photosByReviewId = new Map<string, ReviewDetailPhoto[]>()

    const ratingsByReviewId = new Map<string, ReviewRatingDetail[]>()

    for (const ratingRow of ratingResult.data ?? []) {
        const reviewId = ratingRow.review_id as string
        const nextRatings = ratingsByReviewId.get(reviewId) ?? []
        nextRatings.push({
            key: ratingRow.rating_key as string,
            label: ratingRow.rating_label as string,
            score: Number(ratingRow.score),
        })
        ratingsByReviewId.set(reviewId, nextRatings)
    }

    // 사진마다 한 번씩 서명 URL을 만들면 사진 수만큼 왕복이 늘어납니다.
    // createSignedUrls로 한 번에 받습니다.
    const photoRows = photoResult.data ?? []
    const storagePaths = photoRows.map(
        photoRow => photoRow.storage_path as string
    )
    const signedUrlByPath = new Map<string, string>()

    if (storagePaths.length > 0) {
        const { data: signedUrlResults, error: signedUrlError } =
            await supabase.storage
                .from('review-photos')
                .createSignedUrls(storagePaths, 60 * 60)

        if (signedUrlError) {
            console.error('Failed to sign review photo urls', {
                message: signedUrlError.message,
            })
        }

        for (const result of signedUrlResults ?? []) {
            if (result.path && result.signedUrl) {
                signedUrlByPath.set(result.path, result.signedUrl)
            }
        }
    }

    for (const photoRow of photoRows) {
        const storagePath = photoRow.storage_path as string
        const signedUrl = signedUrlByPath.get(storagePath)

        if (!signedUrl) {
            continue
        }

        const reviewId = photoRow.review_id as string
        const nextPhotos = photosByReviewId.get(reviewId) ?? []
        nextPhotos.push({
            kind: photoRow.kind as ReviewDetailPhoto['kind'],
            signedUrl,
            storagePath,
        })
        photosByReviewId.set(reviewId, nextPhotos)
    }

    const reviewsByPlaceId = new Map<string, ReviewDetailItem[]>()

    for (const reviewRow of reviewRows) {
        const nextReviews =
            reviewsByPlaceId.get(reviewRow.couple_place_id) ?? []
        const sortedTags = (tagsByReviewId.get(reviewRow.id) ?? []).sort(
            (left, right) => left.sort_order - right.sort_order
        )

        nextReviews.push({
            authorId: reviewRow.author_id,
            id: reviewRow.id,
            oneLineReview: reviewRow.one_line_review,
            photos: photosByReviewId.get(reviewRow.id) ?? [],
            rating: Number(reviewRow.rating),
            ratings: ratingsByReviewId.get(reviewRow.id) ?? [],
            tags: sortedTags.map(tagRow => tagRow.label),
        })
        reviewsByPlaceId.set(reviewRow.couple_place_id, nextReviews)
    }

    const detailMap: Record<string, CouplePlaceReviewDetail> = {}

    for (const couplePlaceId of couplePlaceIds) {
        const reviews = reviewsByPlaceId.get(couplePlaceId) ?? []

        detailMap[couplePlaceId] = {
            averageRating:
                reviews.length > 0
                    ? reviews.reduce((sum, review) => sum + review.rating, 0) /
                      reviews.length
                    : null,
            couplePlaceId,
            reviewCount: reviews.length,
            reviewStatus: resolveReviewStatus(reviews, currentUserId),
            reviews,
        }
    }

    return detailMap
}
