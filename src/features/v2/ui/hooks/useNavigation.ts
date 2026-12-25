import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Tab } from '../types/ui.types'

const activeDialog = () => Array.from(document.querySelectorAll('dialog[open]')).at(-1)

export const useNavigation = (initial:Tab) => {
    const [tab,setTab] = useState(initial)
    const [mounted,setMounted] = useState<Tab[]>([initial])
    const positions = useRef({home:0,wish:0,map:0,me:0})
    const previous = useRef(initial)
    const navigate = (next:Tab) => {
        if (previous.current === next) return
        positions.current[previous.current] = window.scrollY
        previous.current = next
        setMounted(old => old.includes(next) ? old : [...old,next])
        setTab(next)
    }
    const showTab = (next:Tab) => {
        if (next === tab) return
        if (history.state?.journalDialog) history.replaceState({journalTab:next},'')
        else history.pushState({journalTab:next},'')
        navigate(next)
    }
    useLayoutEffect(() => {
        window.scrollTo(0,positions.current[tab])
    },[tab])
    useEffect(() => {
        const restore = history.scrollRestoration
        history.scrollRestoration = 'manual'
        history.replaceState({journalTab:initial},'')
        // One browser entry represents the active sheet stack, even if a form
        // swaps sheets or asks for confirmation before it can be dismissed.
        let closing = false
        const track = () => {
            // A save can remove the dialog and then replace its list before the
            // asynchronous popstate arrives. Consume the dialog entry only once.
            if (closing) return
            if (activeDialog()) {
                if (!history.state?.journalDialog) history.pushState({journalDialog:true},'')
            } else if (history.state?.journalDialog) {
                closing = true
                history.back()
            }
        }
        const back = (event:PopStateEvent) => {
            if (closing) {
                closing = false
                track()
                return
            }
            const dialog = activeDialog()
            if (dialog) {
                dialog.dispatchEvent(new Event('cancel',{cancelable:true}))
                requestAnimationFrame(track)
            } else if (event.state?.journalTab) navigate(event.state.journalTab)
        }
        const observer = new MutationObserver(track)
        observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']})
        track()
        window.addEventListener('popstate',back)
        return () => {
            observer.disconnect()
            window.removeEventListener('popstate',back)
            history.scrollRestoration = restore
        }
    },[initial])
    return {tab,mounted,showTab}
}
