import type { Result } from '../../types'

export interface CoupleProfileProps {
    people: Array<Result['self'] | Result['partner']>
    size: number
    heartSize: number
    className: string
}
