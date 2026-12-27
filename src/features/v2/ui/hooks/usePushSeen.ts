import { useEffect, useRef } from 'react'
import type { Session } from '../types/ui.types'
import { matchesSeen } from '../utils/push.utils'

// A mounted tab can be hidden, off screen or underneath a dialog. Only the
// displayed activity is read. Opening the journal never marks an entire list.
export const usePushSeen = <T extends HTMLElement>(
    push: Session['push'], kind: number, target: string | null
) => {
    const ref = useRef<T>(null)
    const id = push?.value?.unread.find(event => matchesSeen(event, {kind, target}))?.id
    const read = push?.read
    useEffect(() => {
        const node = ref.current
        if (!node || !id || !read) return
        let visible = false
        let pending = false
        let active = true
        let timer: number
        const covered = () => {
            const top = Array.from(document.querySelectorAll('dialog[open]')).at(-1)
            return !!top && !top.contains(node)
        }
        const check = () => {
            window.clearTimeout(timer)
            if (!visible || document.hidden || !active || pending) return
            if (covered()) return
            timer = window.setTimeout(() => {
                if (!active || !node.isConnected || !node.getClientRects().length || document.hidden || covered()) return
                pending = true
                read(id).catch(() => {
                    pending = false
                    if (active) timer = window.setTimeout(check, 5000)
                })
            }, 400)
        }
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            check()
        })
        observer.observe(node)
        const dialogs = new MutationObserver(check)
        dialogs.observe(document.body, {attributes:true, attributeFilter:['open'], subtree:true})
        document.addEventListener('visibilitychange', check)
        return () => {
            active = false
            window.clearTimeout(timer)
            document.removeEventListener('visibilitychange', check)
            dialogs.disconnect()
            observer.disconnect()
        }
    }, [id, read])
    return ref
}
