// Suspense and the data view can exchange dialogs during the same React commit.
// Transfer only that page's entry animation. A later visit gets a fresh one.
const replacements = new Map<string, Animation | null>()

export function settlePage(path:string) {
    replacements.set(path,null)
    queueMicrotask(()=>{ if(replacements.get(path)===null) replacements.delete(path) })
}

export function enterPage(node: HTMLDialogElement) {
    const path = node.dataset.pagePath
    if (!path || !node.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // A direct link can mount both the editor and its parent detail.
    // Only the top page may animate.
    const pages = document.querySelectorAll<HTMLDialogElement>('dialog[data-page-path]')
    if (Array.from(pages).some(page => page.dataset.pagePath?.startsWith(path+'/'))) return
    let entry = replacements.get(path)
    replacements.delete(path)
    if (entry === undefined) {
        const style = getComputedStyle(node)
        entry = node.animate([{transform:'translateX(100%)'}, {transform:'none'}], {
            duration: parseFloat(style.animationDuration) * 1000,
            easing: style.animationTimingFunction,
        })
    } else if (entry?.effect instanceof KeyframeEffect) {
        entry.effect.target = node
    }

    return () => {
        const active = entry?.playState === 'running' ? entry : null
        replacements.set(path, active)
        queueMicrotask(() => {
            if (replacements.get(path) !== active) return
            replacements.delete(path)
            active?.cancel()
        })
    }
}
