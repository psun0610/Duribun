import { speechPosition } from '../utils/duri.utils'

const TAP = ['안녕!', '같이 걷자!', '반가워!']
const PET = ['기분 좋아!', '한 번 더!', '헤헤, 좋아!']

export type PetPlayback = {held:boolean; onDone:()=>void}

export const bindDuriTouch = (
    button:HTMLButtonElement, note:HTMLSpanElement, map:HTMLElement,
    pause:()=>void, resume:()=>void, petting:(playback?:PetPlayback)=>void,
) => {
    const events=new AbortController()
    const options={signal:events.signal}
    let pointer:number | undefined
    let last=0, distance=0, turn=0, taps=0, pets=0
    let release:number, hold:number

    const speak=(text:string,quiet=false)=>{
        note.setAttribute('aria-live',quiet?'off':'polite')
        const speaker=button.dataset.speaker
        note.textContent=speaker?speaker+'\n'+text:text
        const obstacles=Array.from((map.parentElement?.parentElement ?? map).querySelectorAll('button, aside'))
            .filter(node=>node!==button)
            .map(node=>node.getBoundingClientRect())
        const at=speechPosition(map.getBoundingClientRect(),button.getBoundingClientRect(),
            note.getBoundingClientRect(),obstacles)
        if (at) {
            note.style.left=at.left+'px'
            note.style.top=at.top+'px'
            note.dataset.side=at.side
        } else delete note.dataset.side
    }
    const reset=()=>{
        window.clearTimeout(hold)
        window.clearTimeout(release)
        const id=pointer
        pointer=undefined
        if (id!==undefined && button.hasPointerCapture(id)) button.releasePointerCapture(id)
        petting()
        delete button.dataset.greet
        delete button.dataset.reaction
        delete button.dataset.held
        button.style.removeProperty('--tilt')
        note.textContent=''
        delete note.dataset.side
    }
    const finish=()=>{
        reset()
        resume()
    }
    const settle=()=>{
        window.clearTimeout(hold)
        delete button.dataset.held
        button.style.removeProperty('--tilt')
        if (button.dataset.reaction==='tap') release=window.setTimeout(finish,1100)
    }
    const respond=(kind:'tap'|'pet',message?:string)=>{
        button.dataset.greet='true'
        speak(message ?? (kind==='tap' ? TAP[taps++ % TAP.length] : PET[pets++ % PET.length]))
        button.dataset.reaction=kind
        if (kind==='pet') {
            petting({held:pointer!==undefined,onDone:finish})
        }
    }
    const play=(kind:'tap'|'pet',message?:string)=>{
        if (button.ariaDisabled==='true' || button.dataset.eating || pointer!==undefined) return
        reset()
        pause()
        respond(kind,message)
        settle()
    }
    // A single finger pets the walker. A second finger hands both touches to MapLibre.
    button.addEventListener('mousedown',event=>event.stopPropagation(),options)
    button.addEventListener('touchstart',event=>{
        if (event.touches.length===1) event.stopPropagation()
    },options)
    map.addEventListener('touchstart',event=>{
        if (event.touches.length>1 && pointer!==undefined) finish()
    },{...options,capture:true})
    button.addEventListener('pointerdown',event=>{
        if (button.ariaDisabled==='true' || button.dataset.eating || button.dataset.reaction==='pet' || pointer!==undefined || !event.isPrimary || event.button!==0) return
        reset()
        pause()
        pointer=event.pointerId
        last=event.clientX
        distance=turn=0
        button.setPointerCapture(pointer)
        button.dataset.held='true'
        hold=window.setTimeout(()=>respond('pet'),280)
    },options)
    button.addEventListener('pointermove',event=>{
        if (event.pointerId!==pointer) return
        const delta=event.clientX-last
        last=event.clientX
        distance+=Math.abs(delta)
        if (distance<6 && !button.dataset.reaction) return
        if (!button.dataset.reaction) {
            window.clearTimeout(hold)
            respond('pet')
        }
        turn=Math.min(12,Math.max(-12,turn*.75+delta*1.8))
        button.style.setProperty('--tilt',turn+'deg')
    },options)
    button.addEventListener('pointerup',event=>{
        if (event.pointerId!==pointer) return
        pointer=undefined
        if (!button.dataset.reaction) respond('tap')
        else if (button.dataset.reaction==='pet') petting({held:false,onDone:finish})
        settle()
    },options)
    const cancel=(event:PointerEvent)=>{
        if (event.pointerId===pointer) finish()
    }
    button.addEventListener('pointercancel',cancel,options)
    button.addEventListener('lostpointercapture',cancel,options)
    button.addEventListener('contextmenu',event=>event.preventDefault(),options)
    button.addEventListener('click',event=>{
        // Physical pointers already responded on release. Keyboard and AT generate detail 0.
        if (event.detail===0 && !button.dataset.reaction) play('pet')
    },options)
    button.addEventListener('keydown',event=>{
        if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return
        event.preventDefault()
        event.stopPropagation()
        if (!event.repeat && !button.dataset.reaction) play('pet')
    },options)
    window.addEventListener('blur',()=>{
        if (pointer!==undefined) finish()
    },options)
    return {
        speak,
        touching:()=>pointer!==undefined || button.dataset.reaction==='pet',
        reset,
        destroy:()=>{events.abort();reset()},
    }
}
