import type { Category } from '../types'

export const commands = ['feed','friends','profile','settings','configure','exclude','invite','cancel',
    'accept','preview','follow','unfollow','unfriend','block','unblock','hide','report','withdraw','pick','source'] as const
export type Command = typeof commands[number]
export type Params = {
    mine?: boolean; offset?: number; post?: string; entry?: string; handle?: string; code?: string
    scope?: number; fields?: number; excluded?: boolean; title?: string; intro?: string
    label?: string; area?: string; inspect?: boolean
}
export type PublicPair = { handle: string; title: string; intro: string }
export type Relation = PublicPair & { kind:'follow'|'friend'|'block' }
export type Comment = {
    comment?: string
    vote?: 'yes'|'no'|'neutral'
    reason?:string
    scores?: {label:string;value:number}[]
}
export type Post = PublicPair & {
    id: string; scope: number; name: string; address: string; category?: Category
    friend: boolean; following: boolean; followers: number; follows: number; count: number
    saved: boolean; average?: number; reviews: Comment[]; tags: string[]; photos: string[]
    mine: boolean; agreed?: number; answered?: number
}
export type Options = {
    scope: number; partner: number; fields: number; partnerFields: number; excluded: boolean
    title: string; intro: string; publishedScope?:number; publishedFields?:number; complete?:boolean
    manual?:boolean; placeTitle?:string; projection?:Post
}
export type Reply = Partial<PublicPair & Options> & {
    ok: boolean; error?: string; cards?: Post[]; more?: boolean; code?: string
    people?: Relation[]; source?: string; saved?: string
}

export function verdict(post:Post) {
    if (post.reviews.length!==2) return ''
    if (post.reviews.every(({vote})=>vote==='yes')) return '둘 다 추천해요'
    if (post.reviews.every(({vote})=>vote==='no')) return '둘 다 아쉬웠어요'
    return ''
}
export const scopes=['우리만 보기','친구 커플','모든 커플']
export const permissions=['추천 여부와 이유','평균 별점','항목별 별점','좋았던 점 태그','공개 가능 사진','한 줄 후기']
export const categories = {restaurant:'음식점',cafe:'카페',activity:'액티비티'}
export const errors:Record<string,string>={
    code:'친구 코드가 만료되었거나 맞지 않아요. 새 친구 코드를 받아 주세요.',
    own:'우리 커플의 코드예요. 다른 커플의 코드를 입력해 주세요.',
    limit:'입력 횟수가 많아요. 10분 후에 다시 시도해 주세요.',
    expired:'연결 상태가 바뀌었어요. 화면을 다시 열어 주세요.',
    missing:'지금은 이 추천을 볼 수 없어요.',
    unmatched:'같은 지점을 찾지 못했어요. 지역과 이름을 확인해 주세요.',
    invalid:'입력한 내용을 확인해 주세요.',
    unavailable:'잠시 후 다시 시도해 주세요.',
}
