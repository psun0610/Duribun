import type { PushItem } from '../../pushClient'

export type PushDestination = { kind: number; targets: string[] }
export type NewActivities = {
    reviews: Set<string>
    turns: Set<string>
    picks: Set<string>
    candidates: Set<string>
}
export type SeenSubject = {kind: PushItem['kind'] | 'pick'; target: PushItem['target']}
