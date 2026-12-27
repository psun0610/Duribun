'use client'

import { useEffect, useMemo } from 'react'
import { sessionLookup } from './utils/sessionLookup'
import { subscribeJournal } from './utils/journalBroadcast'
import { signOut } from '@/features/auth/actions'
import { locateV2, runV2, searchV2 } from '../actions'
import { uploadV2 } from '../upload'
import { detachPush, getPushState, markPushRead, openPush, savePushSettings, viewAnniversary } from '../pushClient'
import { Journal } from './Journal'
import type { Entry } from './types/ui.types'
import type { Result } from '../types'
import { firstState } from './utils/firstState'

export const ProductionJournal = ({firstState: first, ...initialRoute}: Entry & {firstState?:Promise<Result | null>}) => {
    const initial = useMemo(() => firstState(runV2, first), [first])
    const lookup = useMemo(() => sessionLookup(initial.run), [initial])
    const api = useMemo(() => ({
        run: lookup.run, list: lookup.list, demand: lookup.demand,
        search: searchV2, locate: locateV2, upload: uploadV2,
        logout: async () => { await detachPush(); await signOut() },
        push: { getPushState, markPushRead, openPush, savePushSettings, viewAnniversary },
        subscribe: subscribeJournal,
    }), [lookup])
    useEffect(() => {
        const discard = () => { initial.discard(); lookup.clear() }
        const clear = () => { if (document.hidden) discard() }
        document.addEventListener('visibilitychange', clear)
        window.addEventListener('pagehide', discard)
        return () => {
            document.removeEventListener('visibilitychange', clear)
            window.removeEventListener('pagehide', discard)
            lookup.clear()
        }
    }, [lookup, initial])
    return <Journal api={api} initialRoute={initialRoute} />
}
