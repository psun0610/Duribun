import { rubberBand, reducedMotion } from '@/components/ui/motion'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Spinner } from '@/components/ui/Spinner'

import s from './PullRefresh.module.scss'

type Props = { blocked:boolean; pending:boolean; route?:boolean; canRefresh?:()=>boolean }
const marker='duribun.pull.reload'
const threshold=84
const excluded='nav,input,textarea,select,[contenteditable=true],[role=slider],[data-pull-ignore],canvas,video'
function atTop(root:HTMLElement) {
    return root.matches('dialog') ? root.scrollTop<=0 : window.scrollY<=0
}
function canPull(target:EventTarget|null,root:HTMLElement) {
    if(!(target instanceof Element) || target.closest(excluded) || !atTop(root) ||
        target.closest('dialog')!==root.closest('dialog') || document.activeElement?.matches('input,textarea,[contenteditable=true]'))return false
    for(let el:Element|null=target;el && el!==root;el=el.parentElement){
        if(el.scrollHeight>el.clientHeight+1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && (!root.matches('dialog') || el.scrollTop>0))return false
    }
    return true
}

export function PullRefresh(props:Props) {
    const indicator=useRef<HTMLSpanElement>(null)
    const resumed=useRef(false)
    const latest=useRef(props)
    const settle=useRef<(()=>void)|null>(null)
    useLayoutEffect(()=>{
        latest.current=props
        settle.current?.()
    })
    useEffect(()=>{
        const element=indicator.current
        const workspace=element?.closest<HTMLElement>(props.route?'[data-page-path],[data-refresh-page]':'[data-journal-workspace]')
        if(!element || !workspace)return
        const node=element,root=workspace
        const status=node.querySelector('[role=status]')!
        let start:Touch|undefined
        let pulling=false, ready=false, refreshing=false
        let timer=0, hide=0, minimum=0
        const reset=()=>{
            start=undefined
            pulling=ready=false
            if(!refreshing)node.dataset.phase='idle'
        }
        const blocked=()=>{
            const top=Array.from(document.querySelectorAll('dialog[open]')).at(-1)
            return latest.current.blocked || document.hidden || !!root.closest('[hidden]') ||
                (root.matches('dialog') ? top!==root || root.dataset.closing!==undefined : !!top)
        }
        // Only the next document can complete a real page reload.

        try {
            const at=blocked()?0:Number(sessionStorage.getItem(marker))
            if(at)sessionStorage.removeItem(marker)
            const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined
            if (nav?.type==='reload' && Date.now()-at<30000) resumed.current=true
        } catch { /* Storage may be disabled. Reload still works. */ }
        function finish(ok:boolean){
            settle.current=null
            clearTimeout(timer)
            refreshing=false
            node.dataset.phase=ok?'idle':'failed'
            status.textContent=ok?'새로고침 완료':'새로고침하지 못했어요. 다시 시도해 주세요.'
            hide=window.setTimeout(()=>{node.dataset.phase='idle';status.textContent=''},ok?500:2400)
        }
        function loading(){
            clearTimeout(hide)
            refreshing=true
            reset()
            node.dataset.phase='loading'
            status.textContent='새로고침 중'
            timer=window.setTimeout(()=>finish(false),20000)
        }
        if(resumed.current){
            loading()
            minimum=window.setTimeout(()=>{
                settle.current=()=>{if(!latest.current.pending)finish(true)}
                settle.current()
            },300)
        }
        function run(){
            if(refreshing || blocked() || latest.current.canRefresh?.()===false)return reset()
            loading()
            minimum=window.setTimeout(()=>{
                if(blocked() || !atTop(root) || document.activeElement?.matches('input,textarea,[contenteditable=true]')){
                    clearTimeout(timer)
                    refreshing=false
                    status.textContent=''
                    return reset()
                }
                if(navigator.onLine===false)return finish(false)
                try { sessionStorage.setItem(marker,String(Date.now())) } catch { /* Optional animation handoff. */ }
                window.location.reload()
            },220)
        }
        function begin(e:TouchEvent){
            reset()
            if(refreshing || blocked() || e.touches.length!==1 || !canPull(e.target,root))return
            start=e.touches[0]
        }
        function move(e:TouchEvent){
            if(!start)return
            const t=e.touches[0]
            if(blocked() || e.touches.length!==1 || t.identifier!==start.identifier ||
                !e.cancelable || !atTop(root))return reset()
            const x=Math.abs(t.clientX-start.clientX)
            const y=t.clientY-start.clientY
            if(!pulling){
                if(Math.max(x,Math.abs(y))<6)return
                if(y<=x*1.3)return reset()
                pulling=true
                clearTimeout(hide)
                status.textContent=''
            }
            e.preventDefault()
            const fraction=Math.max(0,Math.min(1,y/threshold))
            ready=fraction===1
            node.dataset.phase='pull'
            node.style.setProperty('--progress',String(fraction))
            node.style.setProperty('--drop',52*fraction+(reducedMotion()?0:rubberBand(Math.max(0,y-threshold),16,.22))+'px')
        }
        function end(e:TouchEvent){
            if(start && pulling && ready && !e.touches.length && !blocked())run()
            else reset()
        }
        root.addEventListener('touchstart',begin,{passive:true})
        root.addEventListener('touchmove',move,{passive:false})
        root.addEventListener('touchend',end)
        root.addEventListener('touchcancel',reset)
        window.addEventListener('blur',reset)
        document.addEventListener('visibilitychange',reset)
        return ()=>{
            settle.current=null
            clearTimeout(timer);clearTimeout(minimum);clearTimeout(hide)
            root.removeEventListener('touchstart',begin)
            root.removeEventListener('touchmove',move)
            root.removeEventListener('touchend',end)
            root.removeEventListener('touchcancel',reset)
            window.removeEventListener('blur',reset)
            document.removeEventListener('visibilitychange',reset)
        }
    },[props.route])
    return <span className={s.track} ref={indicator} data-phase="idle" data-pull-refresh="" data-route-pull={props.route || undefined}>
        <span className={s.disc}>
            <svg aria-hidden viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" pathLength="1"/></svg>
            <Spinner/>
        </span>
        <span role="status" aria-atomic="true"/>
    </span>
}
