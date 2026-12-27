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

export const ProductionJournal = (initialRoute: Entry) => {
    const lookup = useMemo(() => sessionLookup(runV2), [])
    const api = useMemo(() => ({
        run: lookup.run, list: lookup.list, demand: lookup.demand,
        search: searchV2, locate: locateV2, upload: uploadV2,
        logout: async () => { await detachPush(); await signOut() },
        push: { getPushState, markPushRead, openPush, savePushSettings, viewAnniversary },
        subscribe: subscribeJournal,
    }), [lookup])
    useEffect(() => {
        const clear = () => { if (document.hidden) lookup.clear() }
        document.addEventListener('visibilitychange', clear)
        window.addEventListener('pagehide', lookup.clear)
        return () => {
            document.removeEventListener('visibilitychange', clear)
            window.removeEventListener('pagehide', lookup.clear)
            lookup.clear()
        }
    }, [lookup])
    return <Journal api={api} initialRoute={initialRoute} />
}
