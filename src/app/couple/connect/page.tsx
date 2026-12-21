import { redirect } from 'next/navigation'

import { Retry } from '@/features/auth/components/Retry'
import { CoupleOnboarding } from '@/features/couple/components/CoupleOnboarding'
import { runV2 } from '@/features/v2/actions'

const CoupleConnectPage = async () => {
    const state = await runV2('state')
    if (state.error === 'forbidden') redirect('/profile/setup')
    if (!state.ok || !state.status) return <Retry href="/couple/connect" />
    if (state.status === 'locked' || state.status === 'deleting') redirect('/app')
    return <CoupleOnboarding initial={state} />
}

export default CoupleConnectPage
