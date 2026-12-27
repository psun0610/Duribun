export const releaseHint = 'duribun:release'
const lastAttempt = 'duribun:applied-build'
const idleTime = 30_000
const valid = /^[A-Za-z0-9_-]{7,96}$/

// Each foreground/idle transition schedules at most one check. A deployment
// hint can wake a long-idle page, but cannot supply a URL or cause a reload.
export function idleRelease(current:string, reload:()=>void) {
    if (!valid.test(current)) return
    let stopped = false
    const opts = {capture:true,passive:true}
    let timer:number | undefined
    let checking:AbortController | undefined
    let quietSince = Date.now()
    let mapMoved = false
    const pointers = new Set<number>()
    const safe = () => !document.hidden && navigator.onLine && !pointers.size && !mapMoved &&
        !stopped && Math.abs(window.scrollY)<2 &&
        !document.querySelector('dialog[open], [role="dialog"]:not([hidden]), [aria-modal="true"]') &&
        !document.activeElement?.matches('input, textarea, select, [contenteditable], [role="textbox"]')
    const check = async () => {
        timer = undefined
        if (!safe() || checking || Date.now()-quietSince<idleTime) return
        const controller = new AbortController()
        checking = controller
        const timeout = window.setTimeout(()=>controller.abort(),6000)
        try {
            const response = await fetch('/build.txt',{cache:'no-store',credentials:'omit',redirect:'error',
                mode:'same-origin',referrerPolicy:'no-referrer',signal:controller.signal})
            if (!response.ok || !response.headers.get('content-type')?.startsWith('text/plain')) return
            const latest = (await response.text()).trim()
            if (controller.signal.aborted || !valid.test(latest) || !safe() || Date.now()-quietSince<idleTime) return
            if (latest===current) { sessionStorage.removeItem(lastAttempt); return }
            // Recheck the destination build once per tab. A stale HTML response
            // or a rollback must never cause an automatic reload loop.
            const last = Number(sessionStorage.getItem(lastAttempt))
            if (last && Date.now()-last<120_000) return
            sessionStorage.setItem(lastAttempt,String(Date.now()))
            reload()
        } catch {
            // Offline, storage denied or interrupted. Keep this page usable.
        } finally {
            clearTimeout(timeout)
            if (checking===controller) checking=undefined
        }
    }
    const schedule = () => {
        clearTimeout(timer)
        if (!document.hidden && navigator.onLine && !pointers.size && !mapMoved)
            timer=window.setTimeout(check,Math.max(0,idleTime-(Date.now()-quietSince)))
    }
    const activity = (event:Event) => {
        if (event.type==='pointerdown' && event instanceof PointerEvent) pointers.add(event.pointerId)
        if ((event.type==='pointerup'||event.type==='pointercancel') && event instanceof PointerEvent) pointers.delete(event.pointerId)
        if (event.type==='visibilitychange' || event.type==='blur') pointers.clear()
        if (event.target instanceof Element && event.target.closest('.maplibregl-map') &&
            ['wheel','pointerdown','keydown'].includes(event.type)) mapMoved=true
        quietSince=Date.now()
        checking?.abort()
        schedule()
    }
    const actions = ['visibilitychange','pageshow','online','offline','focus','blur','scroll','wheel',
        'pointerdown','pointerup','pointercancel','touchmove','keydown','input','click']
    for (const name of actions) {
        window.addEventListener(name,activity,opts)
    }
    window.addEventListener(releaseHint,schedule,opts)
    schedule()
    return () => {
        stopped=true
        for (const name of actions) window.removeEventListener(name,activity,opts)
        window.removeEventListener(releaseHint,schedule,opts)
        checking?.abort()
        clearTimeout(timer)
    }
}
