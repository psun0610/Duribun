'use client'

import { useEffect, useLayoutEffect, useMemo } from 'react'
import { watchDocumentExit } from './utils/documentExit'
import { sessionLookup } from './utils/sessionLookup'
import { subscribeJournal } from './utils/journalBroadcast'
import { signOut } from '@/features/auth/actions'
import { addressesV2, reverseV2, locateV2, runV2, searchV2 } from '../actions'
import { uploadV2 } from '../upload'
import { detachPush, getPushState, markPushRead, openPush, savePushSettings, viewAnniversary } from '../pushClient'
import { Journal } from './Journal'
import type { Entry } from './types/ui.types'
import type { Result } from '../types'
import { firstState, type FirstVisits } from './utils/firstState'

type Props = Entry & {firstState?:Promise<Result | null>; firstVisits?:Promise<FirstVisits | null>}

export const ProductionJournal = ({firstState: first, firstVisits, ...initialRoute}: Props) => {
    useLayoutEffect(watchDocumentExit, [])
    const initial = useMemo(() => firstState(runV2, first, firstVisits), [first,firstVisits])
    const lookup = useMemo(() => sessionLookup(initial.run,initial.takeVisits), [initial])
    const api = useMemo(() => ({
        run: lookup.run, list: lookup.list, demand: lookup.demand,
        search: searchV2, locate: locateV2, reverse:reverseV2, addresses:addressesV2, upload: uploadV2,
        logout: async () => { initial.discard(); lookup.clear(); await detachPush(); await signOut() },
        push: { getPushState, markPushRead, openPush, savePushSettings, viewAnniversary },
        subscribe: subscribeJournal,
    }), [initial, lookup])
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
