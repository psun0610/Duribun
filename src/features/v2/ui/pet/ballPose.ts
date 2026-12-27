import type { PetSpecies } from '../../types'
import { footfall } from '../hooks/stroll'

// Forehead contact in DURI-02's 160-unit profile, measured from the floor at 145.
const profiles = {
    cat:     {x:85, y:41, stride:48, reach:1, toe:6},
    dog:     {x:91, y:38, stride:48, reach:1, toe:6},
    bear:    {x:85, y:40, stride:42, reach:.8, toe:5},
    hamster: {x:72, y:41, stride:34, reach:.6, toe:3},
    mochi:   {x:81, y:49, stride:42, reach:0, toe:0},
} as const

export function makePlayer(node:HTMLButtonElement,reduced:boolean){
    const svg=node.querySelector<SVGSVGElement>('svg[data-walker]')!
    const species=svg.dataset.walker as PetSpecies
    const model=profiles[species]
    const profile=svg.querySelector<SVGGElement>('[data-view=side]')!
    const feet=Array.from(profile.querySelectorAll<SVGGElement>('[data-paw]'))
    const tail=profile.querySelector('[data-tail]')
    const head=profile.querySelector('[data-nod]')
    const cheek=profile.querySelector('[data-blush]')
    const pin=profile.querySelector<SVGGElement>('[data-pin]')!
    const basePin=pin.getAttribute('transform')!
    const scale=node.clientWidth/160*([.76,.84,.92,1][Number(svg.dataset.stage)-1]??1)
    const lift=reduced?0:23
    const crown=pin.hasAttribute('data-top') ? 13 : model.y
    // The SVG viewBox leaves one unit below the feet. Mochi moves as
    // a single body, without the independent two-unit head lift.
    const nodLift=species==='mochi'||reduced ? 0 : 2
    const height=(144-crown+lift+nodLift-1)*scale
    let facing=1,cycle=0,turn=0,reverse=0
    svg.querySelector('[data-view=front]')?.setAttribute('display','none')
    profile.removeAttribute('display')
    function pose(dx:number,dt:number,air:number,bend:number,hit:boolean){
        const moving=Math.abs(dx)>.08
        // Ignore subpixel corrections as a tap settles on the landing circle.
        if(moving){
            reverse=dx*facing<0 ? reverse+Math.abs(dx) : 0
            if(reverse>=3*scale){facing=Math.sign(dx);turn=90;reverse=0}
        }
        turn=Math.max(0,turn-dt)
        cycle+=Math.abs(dx)/(model.stride*scale)
        const weight=reduced || !moving ? 0 : Math.min(1,Math.abs(dx)/(dt*scale*.09))*(1-air)
        const phase=cycle*Math.PI*2
        const push=Math.cos(phase)*weight
        const rise=push*push*2.15
        const squeeze=reduced ? 0 : .072*bend
        const stretch=1-squeeze
        const widen=1+squeeze*.4-(reduced?0:Math.sin(turn/90*Math.PI)*.07)
        const y=145-rise-air*lift
        const tilt=reduced?0:push*1.45-air*1.7
        profile.setAttribute('transform',`translate(80 ${y}) scale(${facing*widen} ${stretch}) rotate(${tilt}) translate(-80 -145)`)
        const nod=reduced?'':`translate(0 ${weight*Math.sin(phase*2)*1.3-2*air}) rotate(${-4-6*air+3*bend} ${model.x} ${crown})`
        head?.setAttribute('transform',nod)
        pin.setAttribute('transform',(head?nod:'')+' '+basePin)
        if(!pin.hasAttribute('data-top')&&facing>0)pin.setAttribute('display','none')
        else pin.removeAttribute('display')
        cheek?.setAttribute('transform',`translate(0 ${3.5*air-2*bend+weight*Math.sin(phase*2-.5)*2.8})`)
        tail?.setAttribute('transform',`rotate(${push*11-air*19} 43 105)`)
        for(const foot of feet){
            const {x,lift:step}=footfall(cycle,model.stride,Number(foot.dataset.paw))
            const sweep=x*weight*model.reach+(Number(foot.dataset.paw)>.2?-4:5)*air
            const depth=20+rise-step*weight*model.toe-air*4
            foot.setAttribute('transform',`rotate(${-Math.atan2(sweep,depth)*180/Math.PI}) scale(1 ${Math.hypot(sweep,depth)/20})`)
        }
        node.style.setProperty('--jump',String(air))
        const state=hit?'hit':air>0?'air':bend>0?'bend':moving?'walk':'ready'
        if(node.dataset.rally!==state)node.dataset.rally=state
    }
    function clear(){
        delete node.dataset.rally
        node.style.removeProperty('--jump')
    }
    return {pose,height,clear,offset:()=>facing*(model.x-80-(reduced?0:3))*scale}
}
