import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {stroll} from './stroll'

export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
export const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

export function useRoomWalk(idlePaused:boolean){
    const pet=useRef<HTMLButtonElement>(null)
    const [walking,walk]=useState(false)
    const [mark,setMark]=useState<{x:number;y:number;key:number}>()
    const journey=useRef<Animation|null>(null)
    const waitUntil=useRef(0)
    const route=useRef(0)
    const markId=useRef(0)
    const stop=useCallback(()=>{
        route.current++
        const a=journey.current,node=pet.current
        if(node && a){
            const parent=node.parentElement!
            // Read the current painted position before cancelling a trip.
            const x=node.offsetLeft/parent.clientWidth,y=node.offsetTop/parent.clientHeight
            a.cancel()
            node.style.left=x*100+'%'
            node.style.top=y*100+'%'
            node.dataset.walk='false'
        }
        journey.current=null;walk(false);setMark(undefined)
        waitUntil.current=performance.now()+3400
    },[])
    const go=useCallback((x:number,y:number,mode:'idle'|'tap'|'catch'='tap')=>{
        const node=pet.current
        if(!node)return
        stop()
        const serial=route.current
        const stage=node.parentElement!
        const w=stage.clientWidth,h=stage.clientHeight
        const gutter=(stage.getBoundingClientRect().left-node.offsetWidth*.41)/w
        const right=Math.max(.5,1+gutter),left=1-right
        x=clamp(x,left,right)
        const shelf=x<.28||x>.71
        // Walk up to the furniture, leaving the front of the snack table clear.
        const min=shelf ? .533:.478
        const max=x<.49&&x>-.13 ? .681:x>.65&&x<1.04 ? .67:.843
        y=clamp(y,min,max)
        if(mode==='tap')setMark({x,y,key:++markId.current})
        const place=(u:number,v:number)=>{
            node.style.left=100*u+'%';node.style.top=100*v+'%'
        }
        const stride=async(u:number,v:number)=>{
            if(serial!==route.current)return false
            const from={x:node.offsetLeft,y:node.offsetTop},to={x:w*u,y:h*v}
            const distance=Math.hypot(to.x-from.x,to.y-from.y)
            if(distance<6||reduceMotion()){place(u,v);return true}
            node.dataset.walk='true'
            walk(true)
            const a=stroll(node,from,to)
            journey.current=a
            const duration=Number(a.effect!.getTiming().duration)
            const budget=mode==='catch'?clamp(distance*1.5,185,520):mode==='tap'?clamp(220+distance*3.1,340,1550):1590
            a.playbackRate=Math.max(mode==='catch'?2.1:1,duration/budget)
            place(u,v)
            try{await a.finished}catch{return false}
            return serial===route.current
        }
        void (async()=>{
            if(mode!=='catch'&&node.offsetTop/h>.708&&y<.7&&Math.abs(node.offsetLeft/w-x)>.22){
                if(!await stride(node.offsetLeft/w,.648))return
            }
            if(!await stride(x,y))return
            journey.current=null;walk(false);setMark(undefined);node.dataset.walk='false'
            waitUntil.current=performance.now()+(mode==='tap'?4800:2200+Math.random()*2200)
        })()
    },[stop])
    const step=useCallback((dx:number,dy:number,quick=false)=>{
        const node=pet.current
        if(!node)return
        const p=node.parentElement!
        go(node.offsetLeft/p.clientWidth+dx,node.offsetTop/p.clientHeight+dy,quick?'catch':'tap')
    },[go])
    useLayoutEffect(()=>{
        waitUntil.current=performance.now()+2650
        const resize=()=>{
            stop()
            const node=pet.current
            if(!node)return
            const parent=node.parentElement!,edge=(node.clientWidth*.41-parent.getBoundingClientRect().left)/parent.clientWidth
            node.style.left=100*clamp(node.offsetLeft/parent.clientWidth,edge,1-edge)+'%'
        }
        window.addEventListener('resize',resize)
        const serial=route
        const currentTrip=journey
        return ()=>{serial.current++;currentTrip.current?.cancel();window.removeEventListener('resize',resize)}
    },[stop])
    useEffect(()=>{
        if(idlePaused||reduceMotion())return
        let turn=0
        const id=window.setInterval(()=>{
            const node=pet.current
            if(!node||node.parentElement?.dataset.game==='true'||journey.current||document.hidden||performance.now()<waitUntil.current||
               document.querySelector('dialog[open],[data-dragging=true]')||node.matches(':active,:focus-visible'))return
            const targets=[[.296,.626],[.637,.571],[.524,.68],[.362,.547],[.712,.62],[.483,.59]]
            const [u,v]=targets[turn++%targets.length]
            if(Math.abs(node.offsetLeft/node.parentElement!.clientWidth-u)>.055)go(u,v,'idle')
        },210)
        return ()=>clearInterval(id)
    },[go,idlePaused])
    return {pet,walking,mark,go,step,stop}
}
