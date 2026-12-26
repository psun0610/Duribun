import type { Result } from '../../types'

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

export function reconcileGrowth(previous:Result|undefined, next:Result) {
    if (!previous?.growth || !next.growth || previous.status!=='active' || next.status!=='active' ||
        !previous.coupleId || previous.coupleId!==next.coupleId || !previous.self?.id ||
        previous.self.id!==next.self?.id || next.growth.revision<=previous.growth.revision) return previous
    return {...previous,growth:next.growth}
}
