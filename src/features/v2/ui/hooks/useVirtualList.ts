import { useLayoutEffect, useRef, useState } from 'react'

import type { PlaceEntry, VirtualEntry } from '../types/virtualList.types'
import { OVERSCAN_PX, VIRTUAL_THRESHOLD } from '../const/virtualList.const'
import { placeKey, sameEntries, virtualEntries } from '../utils/virtualList.utils'

export const useVirtualList = (items: PlaceEntry[], columns: number, estimate: number, retainId?: string) => {
    const list = useRef<HTMLOListElement>(null)
    const [entries, setEntries] = useState<VirtualEntry[]>([])
    const scheduled = useRef<VirtualEntry[]>([])
    const sizes = useRef(new Map<string, number>())
    const width = useRef(0)
    const enabled = items.length > VIRTUAL_THRESHOLD

    useLayoutEffect(() => {
        // New rows and spacers are in place. Restore natural height before paint.
        list.current?.style.removeProperty('min-height')
    }, [entries, enabled])

    useLayoutEffect(() => {
        const node = list.current
        if (!enabled || !node) return
        const dialog = node.closest('dialog')
        const scroller = dialog ?? window
        const keys: string[] = []
        for (let i = 0; i < items.length; i += columns) {
            keys.push(items.slice(i, i + columns).map(placeKey).join(':'))
        }
        const cache = sizes.current
        const retained = new Set(keys)
        for (const key of cache.keys()) if (!retained.has(key)) cache.delete(key)
        const measure = () => {
            const box = node.getBoundingClientRect()
            if (!box.width) return // A hidden tab must keep its previous scroll range.
            if (width.current !== box.width) {
                cache.clear()
                width.current = box.width
            }
            const style = getComputedStyle(node)
            const gap = parseFloat(style.rowGap) || 0
            const columnGap = parseFloat(style.columnGap) || 0
            const albumPhoto = columns > 1 ? (box.width - (columns - 1) * columnGap) / columns : 0
            let focused = retainId ? items.findIndex(item=>placeKey(item)===retainId) : undefined
            for (const child of node.children) {
                const index = Number(child.getAttribute('aria-posinset')) - 1
                if (index < 0) continue
                if (child.contains(document.activeElement)) focused = index
                if (index % columns === 0) cache.set(keys[index / columns], child.getBoundingClientRect().height)
            }
            const top = (dialog?.getBoundingClientRect().top ?? 0) - box.top
            const next = virtualEntries({
                count: items.length, columns, focused, gap,
                heights: keys.map(key => cache.get(key) || estimate + albumPhoto),
                top: top - OVERSCAN_PX, bottom: top + (dialog?.clientHeight ?? window.innerHeight) + OVERSCAN_PX,
            })
            if (sameEntries(scheduled.current, next)) return
            // WebKit can clamp scrollY while old rows are removed, before their
            // replacement spacers mount. Reserve the previous height just for that swap.
            if (box.height) node.style.minHeight = box.height + 'px'
            scheduled.current = next
            setEntries(next)
        }
        let frame = 0
        const schedule = () => {
            if (frame) return
            frame = requestAnimationFrame(() => {
                frame = 0
                measure()
            })
        }
        // Reserve the full scroll area before the first paint.
        if (!node.childElementCount || retainId) measure()
        const observer = new ResizeObserver(measure)
        observer.observe(node)
        if (dialog) observer.observe(dialog)
        scroller.addEventListener('scroll', schedule, {passive:true})
        window.addEventListener('resize', schedule)
        node.addEventListener('focusout', schedule)
        return () => {
            node.style.removeProperty('min-height')
            observer.disconnect()
            cancelAnimationFrame(frame)
            scroller.removeEventListener('scroll', schedule)
            window.removeEventListener('resize', schedule)
            node.removeEventListener('focusout', schedule)
        }
    }, [items, columns, estimate, enabled, retainId])
    return {list, entries, enabled}
}
