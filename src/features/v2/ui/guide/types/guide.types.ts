import type { Session } from '../../types/ui.types'

export interface PairProps {
    session: Session
    editing: boolean
    onContinue: () => void
    onSkip?: () => void
}

export interface GuideProps {
    replayMap?: {map:boolean;setMap:(value:boolean)=>void}
    session: Session
    onFinish: (status: 'done' | 'skipped') => void
    onBack?: () => void
}
