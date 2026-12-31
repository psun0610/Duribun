import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { useState } from 'react'
import { InviteCode } from '@/features/invitation/components/InviteCode'
import { InviteActions } from '@/features/invitation/components/InviteActions'
import type { InviteCodePanelProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'

export const InviteCodePanel = ({state, busy, cancel}: InviteCodePanelProps) => {
    const [feedback, setFeedback] = useState('')
    return <>
        <div className={shared.inputs}>
            <InviteCode code={state.code || ''} label={COPY.code} disabled={busy} notify={setFeedback}/>
            <p role="status">{feedback || COPY.send}</p>
        </div>
        <FixedBottomCTA className={shared.footer}>
            <InviteActions invitation={{kind:'couple', code:state.code || '', name:state.self?.displayName ?? '연인'}}
                disabled={busy} notify={setFeedback} cancel={state.canCancelInvite ? cancel : undefined}/>
        </FixedBottomCTA>
    </>
}
