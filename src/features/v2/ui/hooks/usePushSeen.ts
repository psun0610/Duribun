import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Session } from '../types/ui.types'
import type { SeenSubject } from '../types/push.types'
import type { ReadScreen } from '../utils/screenReads'

// Keep a parent list alive while a nested detail or filter is open.
export function useScreenExit(push:Session['push'],screens:ReadScreen[]) {
    useLayoutEffect(()=>{
        if(!push || document.hidden)return
        const ids=push.screens.sync(screens,push.value?.unread)
        if(ids.length) void push.read(ids).catch(()=>{ /* keep the dots until the next successful exit */ })
    })
}

// Only a visible record is eligible. The parent owns the exit, not the editor.
export const usePushSeen = <T extends HTMLElement>(
    push: Session['push'], kind: SeenSubject['kind'], target: string | null
) => {
    const ref=useRef<T>(null)
    const screens=push?.screens
    const ready=!!push?.value
    useEffect(()=>{
        const node=ref.current
        if (!node || !ready || !screens || !target || (kind!=='pick' && kind!==2 && kind!==3))return
        const observer=new IntersectionObserver(([entry])=>{
            if (entry.isIntersecting && !document.hidden && node.isConnected) {
                screens.expose('detail',[target],kind)
                observer.disconnect()
            }
        })
        observer.observe(node)
        return ()=>observer.disconnect()
    },[screens,ready,kind,target])
    return ref
}
