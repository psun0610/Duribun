import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { Spinner } from '@/components/ui/Spinner'
import type { Session, Tab } from './types/ui.types'
import s from './PullRefresh.module.scss'

type Props = {
    tab: Tab
    revision: Session['revision']
    pending: boolean
    failed: boolean
    blocked: boolean
    refresh: Session['pullRefresh']
    discover: RefObject<null | (()=>Promise<boolean>)>
}

const threshold=84
const excluded='dialog,nav,input,textarea,select,[contenteditable=true],[role=slider],[data-pull-ignore],canvas,video'
function canPull(target:EventTarget|null,root:HTMLElement) {
    if(!(target instanceof Element) || target.closest(excluded) || window.scrollY>0 ||
        document.querySelector('dialog[open]') || document.activeElement?.matches('input,textarea,[contenteditable=true]'))return false
    for(let el:Element|null=target;el && el!==root;el=el.parentElement){
        if(el.scrollHeight>el.clientHeight+1 && /auto|scroll/.test(getComputedStyle(el).overflowY))return false
    }
    return true
}

export function PullRefresh(props:Props) {
    const indicator=useRef<HTMLSpanElement>(null)
    const latest=useRef(props)
    const settle=useRef<(()=>void)|null>(null)
    useLayoutEffect(()=>{
        latest.current=props
        settle.current?.()
    })
    useEffect(()=>{
        const element=indicator.current
        const workspace=element?.closest<HTMLElement>('[data-journal-workspace]')
        if(!element || !workspace)return
        const node=element,root=workspace
        const status=node.querySelector('[role=status]')!
        let start:Touch|undefined
        let pulling=false, ready=false, refreshing=false, disposed=false
        let timer=0, hide=0, minimum=0
        const reset=()=>{
            start=undefined
            pulling=ready=false
            if(!refreshing)node.dataset.phase='idle'
        }
        const blocked=()=>latest.current.blocked || !!document.querySelector('dialog[open]')
        function run(){
            const initial=latest.current
            if(refreshing || blocked())return reset()
            clearTimeout(hide)
            refreshing=true
            reset()
            node.dataset.phase='loading'
            status.textContent='새로고침 중'
            const began=performance.now()
            let finished=false
            const finish=(ok:boolean)=>{
                if(disposed || finished)return
                finished=true
                settle.current=null
                clearTimeout(timer)
                minimum=window.setTimeout(()=>{
                    refreshing=false
                    node.dataset.phase=ok?'idle':'failed'
                    status.textContent=ok?'새로고침 완료':'새로고침하지 못했어요. 다시 시도해 주세요.'
                    hide=window.setTimeout(()=>{node.dataset.phase='idle';status.textContent=''},ok?500:2400)
                },Math.max(0,420-(performance.now()-began)))
            }
            timer=window.setTimeout(()=>finish(false),20000)
            if(initial.tab==='discover'){
                const request=initial.discover.current
                if(!request)return finish(false)
                void request().then(finish,()=>finish(false))
                return
            }
            if(!initial.refresh)return finish(false)
            void initial.refresh().then(ok=>{
                if(disposed || finished)return
                if(ok===false)return finish(false)
                // State and list commits can arrive in separate React renders.
                settle.current=()=>{
                    const now=latest.current
                    if(now.revision!==initial.revision && !now.pending)finish(!now.failed)
                }
                settle.current()
            },()=>finish(false))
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
                !e.cancelable || window.scrollY>0)return reset()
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
            node.style.setProperty('--drop',Math.min(68,52*fraction+Math.max(0,y-threshold)*.14)+'px')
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
            disposed=true
            settle.current=null
            clearTimeout(timer);clearTimeout(minimum);clearTimeout(hide)
            root.removeEventListener('touchstart',begin)
            root.removeEventListener('touchmove',move)
            root.removeEventListener('touchend',end)
            root.removeEventListener('touchcancel',reset)
            window.removeEventListener('blur',reset)
            document.removeEventListener('visibilitychange',reset)
        }
    },[])
    return <span className={s.track} ref={indicator} data-phase="idle" data-pull-refresh="">
        <span className={s.disc}>
            <svg aria-hidden viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" pathLength="1"/></svg>
            <Spinner/>
        </span>
        <span role="status" aria-atomic="true"/>
    </span>
}
