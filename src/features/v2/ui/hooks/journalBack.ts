import {entryPath,pageUrl} from './pagePath'
type Watcher = EventTarget & { destroy():void }
type Browser = Window & { CloseWatcher?:new () => Watcher }

export const activeDialog = () => Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1)
const layers = () => Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'))
    .reduce((count,node) => count + Number(node.dataset.backSteps || 1),0)

const installedAndroid = () => /Android/i.test(navigator.userAgent) && (
    document.referrer.startsWith('android-app://') ||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches
)

// An in-place release reload can preserve a pre-BACK-01 tab without a root flag.
// A second Home reached via another tab must still go back to that tab.
const restoreLegacyRoot = () => {
    const state = history.state
    if (state?.journalRoot !== undefined || !state?.journalTab || state.journalDialog ||
        state.journalWardrobe || state.journalRanking) return
    const nav = window.navigation
    const index = nav?.currentEntry?.index ?? -1
    const prior = index > 0 ? nav.entries()[index-1]?.url : null
    if (index < 0 && history.length !== 1) return
    if (index > 0 && (!prior || new URL(prior).pathname === location.pathname)) return
    history.replaceState({...state,journalRoot:true},'')
}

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
    const onPage = () => {
        restoreLegacyRoot()
        sync()
    }
    window.addEventListener('popstate',onPage)
    onPage()
    return () => {
        stop()
        observer.disconnect()
        document.removeEventListener('visibilitychange',sync)
        window.removeEventListener('popstate',onPage)
    }
}

// Reserve each entry on the opening gesture. Re-pushing from popstate can
// make Chromium skip the entire document on the next hardware Back.
export const trackLayers = (restorePage:(state:PopStateEvent['state'])=>void) => {
    let moving = false
    let dismissing = 0
    let observed = 0
    let frame = 0
    let returnToOrigin = false
    let afterClose:(()=>void) | undefined
    const depth = () => Number(history.state?.journalDialog || 0)
    // A reload may retain the old entry without its in-memory editor.
    // Reconcile in place. Traversing here can skip out of the app on remount.
    const initialDepth = layers()
    const direct=entryPath()
    if(direct && !depth())history.replaceState({...history.state},'',pageUrl(''))
    const syncPath=()=>{
        const path=Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open][data-page-path]')).at(-1)?.dataset.pagePath
        if(path && depth() && path!==('/app/journal/'+entryPath()))history.replaceState({...history.state},'',pageUrl(path))
    }
    const initialIndex = window.navigation?.currentEntry?.index
    if (depth() > initialDepth) {
        history.replaceState({...history.state,journalRestoredFrom:depth(),journalDialog:initialDepth},'')
    }
    let restoredFrom = Number(history.state?.journalRestoredFrom || 0)
    function track() {
        if (moving) return
        const count = layers()
        if (dismissing && count >= dismissing) return
        const returning = dismissing > 0
        dismissing = 0
        const stored = depth()
        // React can remount the same sheet between a history traversal and
        // this listener's popstate. Only a newly opened layer may push.
        // history.state can already point to the destination before our
        // popstate listener runs. A render with unchanged dialog depth must
        // not enqueue another traversal alongside the reload recovery.
        const closed = count < observed
        const opened = count > observed
        observed = count
        // Back can arrive twice during a single sheet's exit animation.
        if (returning && count > stored) return dismiss()
        // Additional Back presses may already have crossed into a prior tab.
        if (returning && !count && !stored) return restorePage(history.state)
        if (closed && count < stored) {
            moving = true
            history.go(count - stored)
        } else if (opened) {
            for (let level=stored+1;level<=count;level++) {
                const path=activeDialog()?.dataset.pagePath
                history.pushState({journalDialog:level,journalTab:history.state?.journalTab},'',path?pageUrl(path):location.href)
            }
        }
        if(!moving && !returning && count===depth())syncPath()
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
        // Only after a real Back, skip stale editor entries behind a restored
        // sheet. A sheet opened since the reload keeps its own ordinary Back.
        const index = window.navigation?.currentEntry?.index
        if (restoredFrom && initialDepth && depth() >= initialDepth && depth() < restoredFrom &&
            (index !== undefined && initialIndex !== undefined ? index < initialIndex :
                !history.state?.journalRestoredFrom && layers() <= initialDepth)) {
            restoredFrom = 0
            history.go(initialDepth - 1 - depth())
            return
        }
        if (moving) {
            moving = false
            const next = afterClose
            afterClose = undefined
            // A traversal can outlive a React transition. Reconcile surviving
            // layers against the entry we actually reached, even if their count
            // did not change (e.g. a receipt replacing a registration sheet).
            observed = depth()
            if (next && observed) {
                afterClose = next
                moving = true
                history.go(-observed)
                return
            }
            if (returnToOrigin && event.state?.journalRanking) {
                moving = true
                afterClose = next
                history.back()
                return
            }
            returnToOrigin = false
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
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-back-steps','data-page-path']})
    window.addEventListener('popstate',back)
    track()
    return {
        leave: (next:()=>void, popRanking = false) => {
            if (!depth() && !popRanking) return next()
            returnToOrigin = popRanking
            afterClose = next
            if (moving) return
            moving = true
            history.go(-depth() - Number(popRanking))
        },
        dispose: () => {
            cancelAnimationFrame(frame)
            observer.disconnect()
            window.removeEventListener('popstate',back)
        },
    }
}
