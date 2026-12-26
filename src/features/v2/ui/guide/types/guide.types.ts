import type { Session } from '../../types/ui.types'

export interface PairProps {
    session: Session
    editing: boolean
    onContinue: () => void
    onSkip?: () => void
}

export interface GuideProps {
    session: Session
    onFinish: (status: 'done' | 'skipped') => void
    onBack?: () => void
}
