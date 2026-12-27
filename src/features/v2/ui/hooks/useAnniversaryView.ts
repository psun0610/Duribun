import { useEffect } from 'react'
import type { Session } from '../types/ui.types'

export const useAnniversaryView = (session: Session, viewing: boolean) => {
    const view = session.api.push?.viewAnniversary
    const eligible = viewing && session.push?.value?.enabled && session.push.value.kinds.includes(6)
    useEffect(() => {
        if (!eligible || !view) return
        // Let the lease expire if connectivity is lost; do not queue an old view.
        const sync = () => { void view(!document.hidden).catch(() => undefined) }
        const hide = () => { void view(false).catch(() => undefined) }
        sync()
        const timer = window.setInterval(() => { if (!document.hidden) sync() }, 30_000)
        document.addEventListener('visibilitychange', sync)
        window.addEventListener('pagehide', hide)
        return () => {
            window.clearInterval(timer)
            document.removeEventListener('visibilitychange', sync)
            window.removeEventListener('pagehide', hide)
            hide()
        }
    }, [view, eligible])
}
