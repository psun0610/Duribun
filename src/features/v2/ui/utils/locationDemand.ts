import type { Kind, Place } from '../../types'

// One queue per journal. Multiple visible copies (map card, podium, album)
// of a place still produce one id, and scrolling past it cancels queued work.
export const locationDemand = () => {
    const targets = new Map<Element,string>()
    const whole = new Set<Kind>()
    const listeners = new Set<() => void>()
    const changed = () => listeners.forEach(notify => notify())
    const watch = (place:Place) => {
        if (place.live !== 'loading') return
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
    const next = (kind:Kind, pending:Set<string>, signal:AbortSignal, priority:string[] = []) =>
        new Promise<string[]>(resolve => {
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
                    // The most recent visit may be off-screen but still anchors the map.
                    const ids = new Set(priority.filter(id=>pending.has(id)))
                    for (const id of targets.values()) if (pending.has(id)) ids.add(id)
                    if (whole.has(kind)) for (const id of pending) {
                        if (ids.size >= 20) break
                        ids.add(id)
                    }
                    if (ids.size) finish([...ids].slice(0,20))
                },80)
            }
            if (signal.aborted) return stop()
            signal.addEventListener('abort',stop,{once:true})
            listeners.add(schedule)
            schedule()
        })
    return {watch,expand,next}
}
