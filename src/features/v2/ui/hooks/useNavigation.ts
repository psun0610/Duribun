import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Category } from '../../types'
import { categoryKeys } from '../const/journal.const'
import type { Tab } from '../types/ui.types'

const activeDialog = () => Array.from(document.querySelectorAll('dialog[open]')).at(-1)

export const useNavigation = (initial:Tab) => {
    const [tab,setTab] = useState<Tab>(() => {
        const saved = history.state?.journalTab
        return ['home','wish','map','me'].includes(saved) ? saved : initial
    })
    const [mounted,setMounted] = useState<Tab[]>([tab])
    const [wardrobe,setWardrobe] = useState(() => !!history.state?.journalWardrobe)
    const [ranking,setRanking] = useState(() => !!history.state?.journalRanking)
    const [category,setCategory] = useState<Category>(() =>
        categoryKeys.find(key => key === history.state?.journalCategory) ?? 'restaurant')
    const inRanking = useRef(ranking)
    const inWardrobe = useRef(wardrobe)
    const opener = useRef<HTMLElement | null>(null)
    const returning = useRef(false)
    const positions = useRef({home:0,wish:0,map:0,me:0})
    const previous = useRef(tab)
    const openRanking = () => {
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        positions.current[tab] = window.scrollY
        history.pushState({journalRanking:true,journalTab:tab,journalCategory:category},'')
        inRanking.current = true
        setRanking(true)
    }
    const openWardrobe = () => {
        const fromSheet = !!history.state?.journalDialog
        opener.current = fromSheet
            ? document.querySelector<HTMLElement>('header button[aria-label="두리의 수첩"]')
            : document.activeElement instanceof HTMLElement ? document.activeElement : null
        positions.current[tab] = window.scrollY
        const url = new URL('/app/wardrobe',location.origin)
        if (process.env.NODE_ENV === 'development' && location.pathname === '/dev/v2-qa') {
            url.pathname = location.pathname
            url.search = location.search
            url.searchParams.set('wardrobe','1')
        }
        const entry = {journalWardrobe:true,journalTab:tab}
        // The notebook already owns an entry. Replace it so Back skips the sheet.
        if (fromSheet) history.replaceState(entry,'',url)
        else history.pushState(entry,'',url)
        inWardrobe.current = true
        setWardrobe(true)
    }
    const navigate = (next:Tab) => {
        if (previous.current === next) return
        positions.current[previous.current] = window.scrollY
        previous.current = next
        setMounted(old => old.includes(next) ? old : [...old,next])
        setTab(next)
    }
    const showTab = (next:Tab) => {
        if (inRanking.current) {
            inRanking.current = false
            setRanking(false)
            history.replaceState({journalTab:next},'')
            navigate(next)
            return
        }
        if (next === tab) return
        if (history.state?.journalDialog) history.replaceState({journalTab:next},'')
        else history.pushState({journalTab:next},'')
        navigate(next)
    }
    useLayoutEffect(() => {
        window.scrollTo(0,wardrobe || ranking ? 0 : positions.current[tab])
        if (!wardrobe && !ranking && returning.current) {
            returning.current = false
            opener.current?.focus({preventScroll:true})
        }
    },[tab,wardrobe,ranking])
    useEffect(() => {
        const restore = history.scrollRestoration
        history.scrollRestoration = 'manual'
        if (!history.state?.journalWardrobe && !history.state?.journalRanking) history.replaceState({journalTab:previous.current},'')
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
            if (event.state?.journalWardrobe) {
                inWardrobe.current = true
                setWardrobe(true)
                return
            }
            if (inWardrobe.current) {
                inWardrobe.current = false
                returning.current = true
                setWardrobe(false)
            }
            if (closing) {
                closing = false
                track()
                return
            }
            // A detail dialog can return to the ranking. Dismiss it before restoring its parent.
            const dialog = activeDialog()
            if (dialog) {
                dialog.dispatchEvent(new Event('cancel',{cancelable:true}))
                requestAnimationFrame(track)
            } else if (event.state?.journalTab) {
                if (!event.state.journalRanking && inRanking.current) returning.current = true
                inRanking.current = !!event.state.journalRanking
                if (inRanking.current && categoryKeys.includes(event.state.journalCategory)) setCategory(event.state.journalCategory)
                setRanking(inRanking.current)
                navigate(event.state.journalTab)
            }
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
    return {tab,mounted,showTab,wardrobe,openWardrobe,ranking,openRanking,category,setCategory}
}
