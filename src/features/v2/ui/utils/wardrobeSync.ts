import type { Growth, Result } from '../../types'

type Snapshot = {coupleId:string;userId:string;growth:Growth}

// This read must not queue behind a slow Next server action.
export async function readWardrobe():Promise<Snapshot|'expired'|undefined> {
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),8000)
    try {
        const response=await fetch('/api/wardrobe',{signal:controller.signal,cache:'no-store'})
        if (response.status===401 || response.status===403) return 'expired'
        if (response.ok) return await response.json()
    } catch {
        // Retain the current draft. The next visible check can recover.
    } finally {
        clearTimeout(timeout)
    }
}

// Broadcast is best-effort. Only the visible shared wardrobe needs this safety check.
// Keep it separate from list/detail invalidation and never replace a local draft.
export function watchWardrobe(check:()=>Promise<void>) {
    let stopped=false
    let checking=false
    let timer:ReturnType<typeof setTimeout>
    const schedule=()=>{
        if (stopped || checking || document.hidden) return
        timer=setTimeout(async()=>{
            if (stopped || document.hidden) return
            checking=true
            try { await check() }
            finally {
                checking=false
                schedule()
            }
        },20000)
    }
    const visibility=()=>{
        clearTimeout(timer)
        // The journal already fetches a fresh snapshot on visibilitychange.
        schedule()
    }
    document.addEventListener('visibilitychange',visibility)
    schedule()
    return ()=>{
        stopped=true
        clearTimeout(timer)
        document.removeEventListener('visibilitychange',visibility)
    }
}

export function reconcileGrowth(previous:Result|undefined, next:Snapshot) {
    if (!previous?.growth || !next.growth || previous.status!=='active' ||
        !previous.coupleId || previous.coupleId!==next.coupleId || !previous.self?.id ||
        previous.self.id!==next.userId || next.growth.revision<=previous.growth.revision) return previous
    return {...previous,growth:next.growth}
}

export function keepNewerGrowth(previous:Result|undefined, next:Result) {
    if (previous?.status!=='active' || !previous.growth || !previous.coupleId || !previous.self) return next
    return reconcileGrowth(next,{growth:previous.growth,coupleId:previous.coupleId,userId:previous.self.id}) ?? next
}
