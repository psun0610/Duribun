import type { Growth, Result } from '../../types'
import { documentExit } from './documentExit'

type Snapshot = {coupleId:string;userId:string;growth:Growth}

// This read must not queue behind a slow Next server action.
export async function readWardrobe():Promise<Snapshot|'expired'|undefined> {
    const exit = documentExit()
    if (exit && !await exit) return
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),8000)
    try {
        const response=await fetch('/api/wardrobe?v=8',{signal:controller.signal,cache:'no-store'})
        if (response.status===401 || response.status===403) return 'expired'
        if (response.ok) return await response.json()
    } catch {
        // Retain the current draft. The delivery handler bounds retries.
    } finally {
        clearTimeout(timeout)
    }
}

export function reconcileGrowth(previous:Result|undefined, next:Snapshot) {
    if (!previous?.growth || !next.growth || previous.status!=='active' ||
        !previous.coupleId || previous.coupleId!==next.coupleId || !previous.self?.id ||
        previous.self.id!==next.userId || next.growth.revision<previous.growth.revision) return previous
    if (next.growth.revision===previous.growth.revision &&
        (next.growth.care?.date??0)<=(previous.growth.care?.date??0)) return previous
    return {...previous,growth:next.growth}
}

export function keepNewerGrowth(previous:Result|undefined, next:Result) {
    if (previous?.status!=='active' || !previous.growth || !previous.coupleId || !previous.self) return next
    return reconcileGrowth(next,{growth:previous.growth,coupleId:previous.coupleId,userId:previous.self.id}) ?? next
}
