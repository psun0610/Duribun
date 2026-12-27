import { useEffect } from 'react'
import { idleRelease } from '../utils/idleRelease'

export function useIdleRelease(available:boolean) {
    useEffect(()=>{
        if (!available || location.pathname!=='/app/places' || location.search || location.hash) return
        return idleRelease(process.env.NEXT_PUBLIC_DURIBUN_RELEASE ?? '',()=>window.location.reload())
    },[available])
}
