type Watcher = EventTarget & { destroy():void }
type Browser = Window & { CloseWatcher?:new () => Watcher }

export const activeDialog = () => Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1)
const layers = () => Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'))
    .reduce((count,node) => count + Number(node.dataset.backSteps || 1),0)

const installedAndroid = () => /Android/i.test(navigator.userAgent) && (
    document.referrer.startsWith('android-app://') ||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches
)

// A native Android close request is not necessarily a popstate. Watch only
// the root, never a dialog or a screen with its own back destination.
export const watchExit = (notify:(visible:boolean)=>void) => {
    const Watch = (window as Browser).CloseWatcher
    if (!installedAndroid() || !Watch) return () => {}
    let watcher:Watcher | undefined
    let timer:number | undefined
    const stop = () => {
        watcher?.destroy()
        watcher = undefined
        if (timer !== undefined) {
            window.clearTimeout(timer)
            timer = undefined
            notify(false)
        }
    }
    const sync = () => {
        if (!history.state?.journalRoot || activeDialog() || document.hidden) return stop()
        if (watcher || timer !== undefined) return
        watcher = new Watch()
        watcher.addEventListener('close',() => {
            watcher = undefined
            if (!history.state?.journalRoot || activeDialog()) return
            notify(true)
            // Leave the next system Back untouched until the hint expires.
            timer = window.setTimeout(() => { stop(); sync() },2000)
        },{once:true})
    }
    const observer = new MutationObserver(sync)
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']})
    document.addEventListener('visibilitychange',sync)
    window.addEventListener('popstate',sync)
    sync()
    return () => {
        stop()
        observer.disconnect()
        document.removeEventListener('visibilitychange',sync)
        window.removeEventListener('popstate',sync)
    }
}

// Reserve each entry on the opening gesture. Re-pushing from popstate can
// make Chromium skip the entire document on the next hardware Back.
export const trackLayers = (restorePage:(state:PopStateEvent['state'])=>void) => {
    let moving = false
    let dismissing = 0
    let frame = 0
    let afterClose:(()=>void) | undefined
    const depth = () => Number(history.state?.journalDialog || 0)
    function track() {
        if (moving) return
        const count = layers()
        if (dismissing && count >= dismissing) return
        const returning = dismissing > 0
        dismissing = 0
        const stored = depth()
        // Back can arrive twice during a single sheet's exit animation.
        if (returning && count > stored) return dismiss()
        if (count < stored) {
            moving = true
            history.go(count - stored)
        } else {
            for (let level=stored+1;level<=count;level++) {
                history.pushState({journalDialog:level,journalTab:history.state?.journalTab},'')
            }
        }
    }
    function dismiss() {
        const dialog = activeDialog()
        if (!dialog || dismissing) return
        const count = layers()
        dismissing = count
        dialog.dispatchEvent(new Event('cancel',{cancelable:true}))
        // A rejected discard or a pending save leaves the current layer open.
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
            if (!dismissing || layers() < count || dialog.hasAttribute('data-closing')) return
            dismissing = 0
            if (depth() >= count) return
            moving = true
            history.go(count-depth())
        })
    }
    const back = (event:PopStateEvent) => {
        if (moving) {
            moving = false
            const next = afterClose
            afterClose = undefined
            next?.()
            track()
            return
        }
        const count = layers()
        const dialog = activeDialog()
        if (dialog && count > depth()) return dismiss()
        if (depth() > count) {
            // Forward must not resurrect a closed form or a discarded draft.
            moving = true
            history.go(count-depth())
        } else if (!dialog) restorePage(event.state)
    }
    const observer = new MutationObserver(track)
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-back-steps']})
    window.addEventListener('popstate',back)
    track()
    return {
        leave: (next:()=>void) => {
            if (!depth()) return next()
            afterClose = next
            moving = true
            history.go(-depth())
        },
        dispose: () => {
            cancelAnimationFrame(frame)
            observer.disconnect()
            window.removeEventListener('popstate',back)
        },
    }
}
