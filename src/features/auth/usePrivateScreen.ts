import { useEffect } from 'react'

export const usePrivateScreen = () => {
    useEffect(() => {
        const hide = () => { document.body.hidden = true }
        const resume = (event: PageTransitionEvent) => {
            if (event.persisted) window.location.reload()
        }
        window.addEventListener('pagehide', hide)
        window.addEventListener('pageshow', resume)
        return () => {
            window.removeEventListener('pagehide', hide)
            window.removeEventListener('pageshow', resume)
        }
    }, [])
}
