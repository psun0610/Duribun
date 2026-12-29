import type { Kind, Place } from '../../types'
import { labelPending } from './places.utils'

// One queue per journal. Multiple visible copies (map card, podium, album)
// of a place still produce one id, and scrolling past it cancels queued work.
export const locationDemand = () => {
    const targets = new Map<Element,string>()
    const pinSets = new Set<readonly string[]>()
    const whole = new Set<Kind>()
    const listeners = new Set<() => void>()
    const changed = () => listeners.forEach(notify => notify())
    let passiveJump = false
    let settleAt = 0
    // Focusing a document or restoring a virtual list can move many screens
    // without the reader navigating there. Keep the visible records, but wait
    // for actual browsing before starting a new batch of provider requests.
    const connect = () => {
        const events = new AbortController()
        const options = {capture:true,passive:true,signal:events.signal}
        let previous = window.scrollY
        let intentUntil = 0
        passiveJump = false
        settleAt = 0
        const interact = (event:Event) => {
            if (event instanceof KeyboardEvent && !['ArrowDown','ArrowUp','PageDown','PageUp','Tab','Home','End',' '].includes(event.key)) return
            if (event.type==='focusin' && (event.target===document.body || event.target===document.documentElement)) return
            intentUntil = Date.now()+1500
            if (passiveJump) {
                passiveJump = false
                changed()
            }
        }
        for (const name of ['wheel','pointerdown','touchstart','keydown','focusin','popstate','hashchange']) {
            window.addEventListener(name,interact,options)
        }
        window.addEventListener('scroll',()=>{
            const y = window.scrollY
            const now = Date.now()
            if (y <= window.innerHeight || now < intentUntil) passiveJump = false
            else if (Math.abs(y-previous)>window.innerHeight) passiveJump = true
            previous = y
            settleAt = now+220
            changed()
        },{passive:true,signal:events.signal})
        return () => events.abort()
    }
    const watch = (place:Place) => {
        if (!labelPending(place)) return
        return (element:HTMLElement | null) => {
            if (!element) return
            const mark = (visible:boolean) => {
                if (visible) targets.set(element,place.id)
                else targets.delete(element)
                changed()
            }
            let observer:IntersectionObserver | undefined
            if (typeof IntersectionObserver === 'undefined') mark(true)
            else {
                observer = new IntersectionObserver(([entry]) => {
                    if (observer) mark(entry.isIntersecting)
                },{rootMargin:'140px 0px'})
                observer.observe(element)
            }
            return () => {
                observer?.disconnect()
                observer = undefined
                targets.delete(element)
            }
        }
    }
    const expand = (kind:Kind) => {
        whole.add(kind)
        changed()
        return () => { whole.delete(kind) }
    }
    // Cards and broad filters may resolve missing legacy labels only. A map
    // explicitly claims the bounded set of coordinates it is displaying.
    const pins = (ids: readonly string[]) => {
        pinSets.add(ids)
        changed()
        return () => { pinSets.delete(ids) }
    }
    const next = (kind:Kind, pending:ReadonlyMap<string,Place>, signal:AbortSignal, priority:string[] = []) =>
        new Promise<string[]>(resolve => {
            const labels = new Set<string>()
            for (const [id,place] of pending) if (labelPending(place)) labels.add(id)
            const first = priority.filter(id=>labels.has(id))
            let timer:ReturnType<typeof setTimeout> | undefined
            const finish = (ids:string[]) => {
                clearTimeout(timer)
                listeners.delete(schedule)
                signal.removeEventListener('abort',stop)
                resolve(ids)
            }
            const stop = () => finish([])
            const schedule = () => {
                if (timer !== undefined) return
                timer = setTimeout(()=>{
                    timer = undefined
                    if (document.hidden) return
                    const ids = new Set<string>()
                    for (const group of pinSets) for (const id of group) if (pending.has(id)) ids.add(id)
                    if (!ids.size && !whole.has(kind) && !first.length) {
                        if (passiveJump && kind==='visited') return
                        if (Date.now()<settleAt) { schedule(); return }
                    }
                    for (const id of first) ids.add(id)
                    if (kind!=='visited' || !passiveJump) {
                        for (const id of targets.values()) if (labels.has(id)) ids.add(id)
                    }
                    if (whole.has(kind)) for (const id of labels) {
                        if (ids.size >= 20) break
                        ids.add(id)
                    }
                    if (ids.size) finish([...ids].slice(0,20))
                },first.length || whole.has(kind) ? 80 : Math.max(80,settleAt-Date.now()))
            }
            if (signal.aborted) return stop()
            signal.addEventListener('abort',stop,{once:true})
            listeners.add(schedule)
            schedule()
        })
    return {watch,expand,pins,next,connect}
}
