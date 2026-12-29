import { useLayoutEffect, type RefObject } from 'react'

const editable = 'textarea, input:not([type]), input:is([type=text],[type=tel],[type=email],[type=url],[type=number],[type=search],[type=password])'

// A WebView may already have resized the entire page. Use only the obstruction
// that remains in the layout viewport and never infer a fixed keyboard height.
export function useSheetViewport(ref:RefObject<HTMLDialogElement|null>) {
    useLayoutEffect(()=>{
        const sheet=ref.current
        if (!sheet) return
        const viewport=window.visualViewport
        let baseline=window.innerHeight
        let width=window.innerWidth
        let frame=0
        let editing=false
        const focused=()=>{
            const field=document.activeElement
            return field instanceof HTMLElement && field.matches(editable) && field.closest('dialog')===sheet ? field : null
        }
        const reveal=()=>{
            const field=focused()
            if (!field || !sheet.open || !sheet.hasAttribute('data-keyboard')) return
            const header=sheet.querySelector(':scope > header')
            const footer=sheet.querySelector('[data-sheet-actions]')
            const box=sheet.getBoundingClientRect()
            const top=(header && getComputedStyle(header).position==='sticky' ? header.getBoundingClientRect().bottom : box.top)+8
            let bottom=box.bottom-8
            if (footer && getComputedStyle(footer).position==='sticky') bottom=Math.min(bottom,footer.getBoundingClientRect().top-8)
            const rect=field.getBoundingClientRect()
            if (rect.top<top) sheet.scrollTop+=rect.top-top
            else if (rect.bottom>bottom) sheet.scrollTop+=Math.min(rect.bottom-bottom,rect.top-top)
        }
        const schedule=()=>{
            cancelAnimationFrame(frame)
            frame=requestAnimationFrame(reveal)
        }
        const sync=()=>{
            if (viewport && viewport.scale!==1) return
            const height=viewport?.height ?? innerHeight
            const offset=viewport?.offsetTop ?? 0
            if (width!==innerWidth) {
                width=innerWidth
                baseline=innerHeight
            }
            baseline=Math.max(baseline,innerHeight)
            if (focused()) editing=true
            const keyboard=editing && baseline-height>90
            if (!keyboard && !focused()) {
                editing=false
                baseline=innerHeight
            }
            if (keyboard) {
                sheet.style.setProperty('--sheet-visible-height',height+'px')
                sheet.style.setProperty('--sheet-obstruction',Math.max(0,innerHeight-height-offset)+'px')
            }
            sheet.toggleAttribute('data-keyboard',keyboard)
            sheet.toggleAttribute('data-compact',keyboard && height<440)
            if (keyboard) schedule()
        }
        sync()
        sheet.addEventListener('focusin',sync)
        sheet.addEventListener('input',schedule)
        window.addEventListener('resize',sync)
        viewport?.addEventListener('resize',sync)
        viewport?.addEventListener('scroll',sync)
        return ()=>{
            cancelAnimationFrame(frame)
            sheet.removeEventListener('focusin',sync)
            sheet.removeEventListener('input',schedule)
            window.removeEventListener('resize',sync)
            viewport?.removeEventListener('resize',sync)
            viewport?.removeEventListener('scroll',sync)
            sheet.removeAttribute('data-keyboard')
            sheet.removeAttribute('data-compact')
            for (const key of ['visible-height','obstruction']) sheet.style.removeProperty('--sheet-'+key)
        }
    },[ref])
}
