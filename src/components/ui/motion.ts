// The room simulation and rendered steps must share one clock even outside a browser.
export const roomMotion = {
    walkHome:1480, enter:1320, invitedStep:420, approach:1350, join:1290, pass:1070, cancel:880,
} as const

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function rubberBand(distance:number, limit:number, gain=0.42) {
    const pull = distance * gain
    return pull / (1 + Math.abs(pull) / limit)
}

// One continuous resistance curve. 84px of touch travel still exposes 52px.
export function refreshDrop(progress:number) {
    return 72 * -Math.expm1(Math.max(0,progress) * Math.log(20/72))
}

type Motion = 'morph'|'shared'|'panel'|'exit'|'sheet-close'|'snack-flight'|'pair-pop'|'pair-flash'
type Timing = Motion|'map'|'walk-delay'|'walk-min'|'walk-max'|'walk-step'|'walk-hamster'|'walk-bear'|'return-min'|'return-max'

export function motionTime(style:CSSStyleDeclaration, kind:Timing) {
    const duration = parseFloat(style.getPropertyValue('--motion-'+kind))
    return Number.isFinite(duration) ? duration : 0
}

export function motionOptions(node:Element, kind:Motion) {
    const style = getComputedStyle(node)
    const curve = kind==='exit' || kind==='sheet-close' || kind==='snack-flight' ? kind :
        kind==='pair-pop' || kind==='pair-flash' ? 'out' : 'journal'
    return {
        duration:motionTime(style,kind),
        easing:style.getPropertyValue('--ease-'+curve).trim() || 'ease-out',
    }
}

export function morphMark(node:HTMLElement|null, selected:boolean) {
    if (!node?.animate || reducedMotion()) return
    return node.animate([
        { transform:'scale(1)' },
        { transform:selected?'scale(1.08,.76)':'scale(.86,1.08)', offset:.23 },
        { transform:selected?'scale(.97,1.19)':'scale(1.03,.92)', offset:.56 },
        { transform:'scale(1)' },
    ], motionOptions(node,'morph'))
}

// The dialog reveals the crop while its contained image changes scale uniformly.
export type PhotoOrigin = () => HTMLImageElement|null
export function sharePhoto(dialog:HTMLDialogElement, origin:PhotoOrigin, closing:boolean) {
    if (!dialog.animate || reducedMotion()) return
    const source = origin()
    const target = dialog.querySelector<HTMLImageElement>('[data-viewed-photo][aria-hidden="false"] img')
    if (!source?.naturalWidth || !target || source.src!==target.src) return
    const from = source.getBoundingClientRect()
    const to = dialog.getBoundingClientRect()
    if (!from.width || !from.height || !to.width || !to.height || from.bottom<=0 || from.top>=innerHeight) return
    const scale = Math.max(from.width/source.naturalWidth,from.height/source.naturalHeight) /
        Math.min(to.width/source.naturalWidth,to.height/source.naturalHeight)
    const x = from.left+from.width/2-to.left-to.width/2
    const y = from.top+from.height/2-to.top-to.height/2
    const inset = [from.top-to.top,to.right-from.right,to.bottom-from.bottom,from.left-to.left]
    const options:KeyframeAnimationOptions = {...motionOptions(dialog,closing?'sheet-close':'shared'),
        fill:closing?'forwards':'none'}
    const order = (frames:Keyframe[]) => closing ? frames.reverse() : frames
    const zoom = target.animate(order([{transform:'translate('+x+'px,'+y+'px) scale('+scale+')'},{transform:'none'}]),options)
    const reveal = dialog.animate(order([
        {clipPath:'inset('+inset.join('px ')+'px round 16px)'},
        {clipPath:'inset(0px 0px 0px 0px round 0px)'},
    ]),options)
    reveal.addEventListener('cancel',()=>zoom.cancel(),{once:true})
    return reveal
}
