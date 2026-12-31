import { HOME_LOOKUP_LIMIT } from '../../homeMapLimit'
import type { Place } from '../../types'

// Only mounted, active maps request coordinates. Neither scrolling a list
// nor restoring an initial snapshot is a reason to contact the provider.
export const locationDemand = () => {
    const pinSets = new Map<readonly string[],boolean>()
    const listeners = new Set<() => void>()
    const pins = (ids:readonly string[], home=false) => {
        pinSets.set(ids,home)
        listeners.forEach(notify => notify())
        return () => { pinSets.delete(ids) }
    }
    const next = (pending:ReadonlyMap<string,Place>, signal:AbortSignal) =>
        new Promise<{ids:string[];home:boolean}>(resolve => {
            let timer:ReturnType<typeof setTimeout> | undefined
            const finish = (ids:string[],home=false) => {
                clearTimeout(timer)
                listeners.delete(schedule)
                signal.removeEventListener('abort',stop)
                resolve({ids,home})
            }
            const stop = () => finish([])
            const schedule = () => {
                if (timer !== undefined || !pinSets.size) return
                timer = setTimeout(()=>{
                    timer = undefined
                    if (document.hidden) return
                    const ids = new Set<string>()
                    let home=true
                    for (const [group,isHome] of pinSets) for (const id of group) {
                        if (!pending.has(id)) continue
                        ids.add(id)
                        if (!isHome) home=false
                    }
                    if (ids.size) finish([...ids].slice(0,home?HOME_LOOKUP_LIMIT:20),home)
                },80)
            }
            if (signal.aborted) return stop()
            signal.addEventListener('abort',stop,{once:true})
            listeners.add(schedule)
            schedule()
        })
    return {pins,next}
}
