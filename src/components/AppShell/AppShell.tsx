'use client'

import { useEffect, useRef } from 'react'

import type { AppShellProps } from './types/appShell.types'

import styles from './AppShell.module.scss'

export const AppShell = ({ children }: AppShellProps) => {
    const shell = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const root = shell.current
        if (!root || !matchMedia('(pointer: coarse)').matches) return
        // WebKit can still dispatch its own page-scale gesture. Do not cancel
        // touch/pointer events used by the map, the gallery or native scrolling.
        const preventPageScale = (event:Event) => {
            if (event.cancelable) event.preventDefault()
        }
        root.addEventListener('gesturestart', preventPageScale, {passive:false})
        root.addEventListener('gesturechange', preventPageScale, {passive:false})
        return () => {
            root.removeEventListener('gesturestart', preventPageScale)
            root.removeEventListener('gesturechange', preventPageScale)
        }
    }, [])
    return <div className={styles.shell} ref={shell}>{children}</div>
}
