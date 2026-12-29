import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { Category } from '../../types'
import { categoryKeys } from '../const/journal.const'
import type { Tab } from '../types/ui.types'

import { activeDialog, trackLayers, watchExit } from './journalBack'

export const useNavigation = (initial:Tab, journey:boolean) => {
    const [exitHint,setExitHint] = useState(false)
    const stack = useRef<ReturnType<typeof trackLayers> | null>(null)
    const [tab,setTab] = useState<Tab>(() => {
        const saved = history.state?.journalTab
        return ['home','wish','discover','map','me'].includes(saved) ? saved : initial
    })
    const [mounted,setMounted] = useState<Tab[]>([tab])
    const [wardrobe,setWardrobe] = useState(() => !!history.state?.journalWardrobe)
    const [room,setRoom] = useState(() => !!history.state?.journalRoom)
    const [ranking,setRanking] = useState(() => !!history.state?.journalRanking)
    const [category,setCategory] = useState<Category>(() =>
        categoryKeys.find(key => key === history.state?.journalCategory) ?? 'restaurant')
    const inRanking = useRef(ranking)
    const inWardrobe = useRef(wardrobe)
    const opener = useRef<HTMLElement | null>(null)
    const trigger = useRef('')
    const returning = useRef(false)
    const positions = useRef({home:0,wish:0,discover:0,map:0,me:0})
    const previous = useRef(tab)
    const openRanking = ():void => {
        if (history.state?.journalDialog) return stack.current?.leave(openRanking)
        trigger.current = ''
        opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        positions.current[tab] = window.scrollY
        history.pushState({journalRanking:true,journalTab:tab,journalCategory:category},'')
        inRanking.current = true
        setRanking(true)
    }
    const openSpace = (toRoom:boolean,fromSheet = !!history.state?.journalDialog):void => {
        if (history.state?.journalDialog) return stack.current?.leave(() => openSpace(toRoom,true))
        if (!inWardrobe.current) {
            trigger.current = fromSheet ? 'button[data-notebook-trigger]'
                : toRoom ? '[data-room-trigger]' : '[data-closet-trigger]'
            opener.current = document.querySelector<HTMLElement>(trigger.current)
            positions.current[tab] = window.scrollY
        }
        const url = new URL(toRoom?'/app/room':'/app/wardrobe',location.origin)
        if (process.env.NODE_ENV === 'development' && location.pathname === '/dev/v2-qa') {
            url.pathname = location.pathname
            url.search = location.search
            url.searchParams.delete(toRoom?'wardrobe':'room')
            url.searchParams.set(toRoom?'room':'wardrobe','1')
        }
        const entry = {journalWardrobe:true,journalRoom:toRoom,journalTab:tab}
        history.pushState(entry,'',url)
        inWardrobe.current = true
        setRoom(toRoom)
        setWardrobe(true)
    }
    const navigate = (next:Tab) => {
        if (previous.current === next) return
        positions.current[previous.current] = window.scrollY
        previous.current = next
        setMounted(old => old.includes(next) ? old : [...old,next])
        setTab(next)
    }
    const showTab = (next:Tab):void => {
        // A same-tab update may leave a parent dialog open. Only unwind the
        // layers React actually removed, never the whole tab's history.
        if (next === previous.current && !inRanking.current) return
        if (next === previous.current && inRanking.current) {
            return stack.current?.leave(()=>{
                inRanking.current = false
                setRanking(false)
            },true)
        }
        if (history.state?.journalDialog) return stack.current?.leave(() => showTab(next))
        if (inRanking.current) {
            inRanking.current = false
            setRanking(false)
            history.replaceState({journalTab:next,journalRoot:false},'')
            navigate(next)
            return
        }
        if (next === tab) return
        history.pushState({journalTab:next,journalRoot:false},'')
        navigate(next)
    }
    useLayoutEffect(() => {
        window.scrollTo(0,wardrobe || ranking ? 0 : positions.current[tab])
        if (!wardrobe && !ranking && returning.current) {
            returning.current = false
            // WebKit can reset focus after popstate. Keep any new user focus.
            const restore = () => {
                const el = opener.current?.isConnected ? opener.current :
                    trigger.current ? document.querySelector<HTMLElement>(trigger.current) : null
                el?.focus({preventScroll:true})
            }
            restore()
            const frame = requestAnimationFrame(() => {
                if (document.activeElement === document.body && !activeDialog()) restore()
            })
            return () => cancelAnimationFrame(frame)
        }
    },[tab,wardrobe,room,ranking])
    useEffect(() => {
        const restore = history.scrollRestoration
        history.scrollRestoration = 'manual'
        if (!history.state?.journalWardrobe && !history.state?.journalRanking && !history.state?.journalDialog && !history.state?.journalTab) {
            history.replaceState({journalTab:previous.current,journalRoot:true},'')
        }
        const layers = trackLayers(state => {
            if (!state?.journalTab) return
            if (state.journalWardrobe) {
                inWardrobe.current = true
                setRoom(!!state.journalRoom)
                setWardrobe(true)
                return
            }
            if (inWardrobe.current) {
                inWardrobe.current = false
                returning.current = true
                setRoom(false)
                setWardrobe(false)
            }
            if (!state.journalRanking && inRanking.current) returning.current = true
            inRanking.current = !!state.journalRanking
            if (inRanking.current && categoryKeys.includes(state.journalCategory)) setCategory(state.journalCategory)
            setRanking(inRanking.current)
            navigate(state.journalTab)
        })
        stack.current = layers
        return () => {
            layers.dispose()
            stack.current = null
            history.scrollRestoration = restore
        }
    },[initial])
    useEffect(() => {
        if (!wardrobe && !ranking && !journey) return watchExit(setExitHint)
    },[tab,wardrobe,ranking,journey])
    return {exitHint,tab,mounted,showTab,wardrobe,room,openRoom:()=>openSpace(true),openWardrobe:()=>openSpace(false),
        ranking,openRanking,category,setCategory}
}
