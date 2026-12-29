import type { Place } from '../../types'

// Only mounted, active maps request coordinates. Neither scrolling a list
// nor restoring an initial snapshot is a reason to contact the provider.
export const locationDemand = () => {
    const pinSets = new Set<readonly string[]>()
    const listeners = new Set<() => void>()
    const pins = (ids:readonly string[]) => {
        pinSets.add(ids)
        listeners.forEach(notify => notify())
        return () => { pinSets.delete(ids) }
    }
    const next = (pending:ReadonlyMap<string,Place>, signal:AbortSignal) =>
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
                if (timer !== undefined || !pinSets.size) return
                timer = setTimeout(()=>{
                    timer = undefined
                    if (document.hidden) return
                    const ids = new Set<string>()
                    for (const group of pinSets) for (const id of group) if (pending.has(id)) ids.add(id)
                    if (ids.size) finish([...ids].slice(0,20))
                },80)
            }
            if (signal.aborted) return stop()
            signal.addEventListener('abort',stop,{once:true})
            listeners.add(schedule)
            schedule()
        })
    return {pins,next}
}
