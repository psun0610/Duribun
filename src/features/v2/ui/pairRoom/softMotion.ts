import type { PetSpecies } from '../../types'
import {footfall} from '../hooks/stroll'

export function bindSoftMotion(art:SVGGElement,species:PetSpecies) {
    const button=art.closest<SVGSVGElement>('[data-buddy]')
    if (!button) return
    const [height,tilt,lift,reach]={
        cat:[2.5,1.2,6,.75],dog:[3.1,1.4,6,.78],hamster:[1.6,1.5,3,.46],bear:[1.9,2,4,.58],mochi:[2.5,1.2,0,0],
    }[species]

    const frames=Array.from(art.querySelectorAll<SVGGElement>('[data-view]'),node=>({
        name:node.dataset.view,node, start:node.querySelector('[data-pin]')?.getAttribute('transform'),
        pin:node.querySelector('[data-pin]'),
        feet:Array.from(node.querySelectorAll<SVGGElement>('[data-paw]')),
        nod:node.querySelector('[data-nod]'),
        tail:node.querySelector('[data-tail]'),
        cheeks:Array.from(node.querySelectorAll('[data-blush]')),
    }))
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    let cycle=0, id=0, previous=0, settle=0, turned=0, started=0, lastDirection=0
    let active=frames[0], wasWalking=false, wasMoving=false
    const springs=[{x:0,v:0},{x:0,v:0}]
    const show=(view:string)=>{
        const frame=frames.find(f=>f.name===view)!
        if (frame!==active) {
            active.node.setAttribute('display','none')
            frame.node.removeAttribute('display')
            active=frame
        }
        if (frame.pin) {
            const top=frame.pin.hasAttribute('data-top')
            frame.pin.removeAttribute('display')
            if (!top && view==='near') frame.pin.setAttribute('transform','translate(7 3)')
        }
    }
    const rest=()=>{
        show('front')
        for (const f of frames) {
            if (f.name==='front' && button.dataset.face==='left') f.node.setAttribute('transform','translate(160 0) scale(-1 1)')
            else f.node.removeAttribute('transform')
            for (const part of [...f.feet,...f.cheeks]) part.removeAttribute('transform')
        }
        for (const spring of springs) spring.x=spring.v=0
        previous=id=lastDirection=0
        wasWalking=wasMoving=false
    }
    const draw=(time:number)=>{
        if(reduced.matches)return rest()
        const dt=previous?Math.min(1/30,(time-previous)/1000):1/60
        previous=time
        const {walk,reaction,eating,held}=button.dataset
        const walking=walk==='true', moving=walking || !!reaction || !!eating
        if (moving) settle=time+800
        if (time>settle) return rest()
        const dx=button.dataset.face==='left'?-1:1
        const stride=species==='hamster'?34:species==='bear'?42:48
        const duration=species==='hamster'?.398:species==='bear'?.565:.510
        if(walking || wasWalking) cycle=walking ? (!wasWalking ? 0 : cycle+dt/duration) : 0
        const dir=dx<0 ? -1 : 1
        if (walking && (!wasWalking || dir!==lastDirection)) {
            started=time
            turned=wasWalking ? time+70 : time
            lastDirection=dir
        } else if (!walking && wasWalking) turned=time+100
        const stopNow=reaction || eating || held
        const view=stopNow ? 'front' : walking
            ? time<turned ? 'front' : time-started<145 ? 'near' : 'side'
            : time<turned ? 'near' : 'front'
        const flip=dir<0 && (view==='side' || view==='near')
        show(view)
        const phase=cycle*2*Math.PI
        const weight=walking ? Math.min(1,cycle*5) : 0
        const push=Math.cos(phase)*weight
        const reverse=flip || (view==='front' && dir<0)?'translate(160 0) scale(-1 1)':''
        const rise=push*push*height
        active.node.setAttribute('transform',`translate(0 ${-rise}) rotate(${push*tilt} 80 126) ${reverse}`)
        const bob=weight*Math.sin(phase*2-.4)*1.5
        active.nod?.setAttribute('transform',`translate(0 ${bob})`)
        if (active.pin && active.name==='side') active.pin.setAttribute('transform',`${active.start} translate(0 ${bob})`)
        active.tail?.setAttribute('transform',`rotate(${Math.sin(phase*(species==='dog'?1:.5))*(species==='dog'?14:8)} 43 105)`)
        for (const foot of active.feet) {
            const paw=footfall(cycle,Math.abs(stride),Number(foot.dataset.paw))
            const x=weight*paw.x*reach
            const y=rise-paw.lift*weight*lift
            // Keep the upper end tucked under the original belly. Arc the toe
            // from the shoulder and maintain the floor height in stance.
            const length=Math.hypot(x,20+y)
            const angle=-Math.atan2(x,20+y)
            foot.setAttribute('transform',`rotate(${angle*180/Math.PI}) scale(1 ${length/20})`)
        }
        for (const [i,spring] of springs.entries()) {
            const side=i===0 ? -1 : 1
            const speed=reaction==='pet' ? .017 : .03
            const target=walking ? 1.3+3.7*Math.cos(phase*2+side*.56)+push*side
                : moving ? 1.7+3*Math.sin(time*speed+side*.6) : 0
            if (!moving && wasMoving) spring.v+=58
            for (let n=0;n<3;n++) {
                spring.v+=((target-spring.x)*480-spring.v*19)*dt/3
                spring.x+=spring.v*dt/3
            }
            const cheek=active.cheeks[i]
            cheek?.setAttribute('transform',`translate(${side*spring.x*.23} ${spring.x})`)
        }
        wasMoving=moving
        wasWalking=walking
        id=requestAnimationFrame(draw)
    }
    const wake=()=>{
        settle=performance.now()+800
        if (!id) id=requestAnimationFrame(draw)
    }
    const observer=new MutationObserver(wake)
    observer.observe(button,{attributes:true,attributeFilter:['data-walk','data-reaction','data-eating','data-face']})

    wake()
    return ()=>{
        observer.disconnect()

        cancelAnimationFrame(id)
    }
}
