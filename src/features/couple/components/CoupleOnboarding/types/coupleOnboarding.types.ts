import type { Result } from '@/features/v2/types'

export type Mode = 'select' | 'create' | 'join' | 'waiting' | 'cancel' | 'active'
export interface CoupleOnboardingProps {
    initial: Result
    preview?: typeof import('@/features/couple/previewInvitation').previewInvitation
    run?: typeof import('@/features/v2/actions').runV2
    logout?: () => Promise<void>
    home?: string
}
export interface ModeSelectorProps { busy:boolean; create:()=>void; navigate: (mode: Mode) => void }
export interface ParticipantProps { person: Result['partner'] }
export interface InviteCodePanelProps {
    state: Result
    busy: boolean
    refresh: () => void
    cancel: () => void
}
export interface JoinCoupleFormProps {
    join: boolean
    busy: boolean
    error: string
    onEdit: () => void
    onSave: (value: string) => void
}
