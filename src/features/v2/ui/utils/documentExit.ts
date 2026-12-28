// WebKit can refuse even same-origin requests from the old document between
// beforeunload and pagehide. Only pause new reads, never writes or navigation.
let pending: Promise<boolean> | undefined
export const documentExit = () => pending

export function watchDocumentExit() {
    let resolve: ((resume:boolean)=>void) | undefined
    let fallback: ReturnType<typeof setTimeout> | undefined
    const settle = (resume:boolean) => {
        clearTimeout(fallback)
        pending = resume ? undefined : Promise.resolve(false)
        resolve?.(resume)
        resolve = undefined
    }
    const resume = () => settle(true)
    const leave = () => {
        if (!pending) pending = new Promise(done=>{resolve=done})
        clearTimeout(fallback)
        // A cancelled prompt or stopped navigation need not emit pageshow.
        fallback = setTimeout(resume, 5000)
    }
    const hide = (event:PageTransitionEvent) => {
        if (event.persisted && !pending) leave()
        clearTimeout(fallback)
        if (!event.persisted) settle(false)
    }
    const interact = (event:Event) => {
        if (resolve && event.isTrusted) resume()
    }
    window.addEventListener('beforeunload',leave)
    window.addEventListener('pagehide',hide)
    window.addEventListener('pageshow',resume)
    window.addEventListener('pointerdown',interact,true)
    window.addEventListener('keydown',interact,true)
    return () => {
        window.removeEventListener('beforeunload',leave)
        window.removeEventListener('pagehide',hide)
        window.removeEventListener('pageshow',resume)
        window.removeEventListener('pointerdown',interact,true)
        window.removeEventListener('keydown',interact,true)
        settle(false)
        pending = undefined
    }
}
