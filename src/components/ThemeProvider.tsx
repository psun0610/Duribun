'use client'

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { THEME_KEY, validTheme, type Theme } from '@/lib/themes'

const change = 'duribun-theme-change'
const apply = (theme:Theme) => {
    document.documentElement.dataset.theme=theme
    window.dispatchEvent(new Event(change))
}
const subscribe = (notify:()=>void) => {
    window.addEventListener(change,notify)
    return ()=>window.removeEventListener(change,notify)
}
const current = () => validTheme(document.documentElement.dataset.theme)
const server = ():Theme => 'pink'

const ThemeContext=createContext<{theme:Theme;setTheme:(key:Theme)=>void;unsaved:boolean}|null>(null)

export const ThemeProvider=({children}:{children:ReactNode})=>{
    const theme=useSyncExternalStore(subscribe,current,server)
    const [unsaved,setUnsaved]=useState(false)
    useEffect(()=>{
        const sync=(event:StorageEvent)=>{
            if (event.key!==null && event.key!==THEME_KEY) return
            apply(validTheme(event.newValue))
            setUnsaved(false)
        }
        window.addEventListener('storage',sync)
        return ()=>window.removeEventListener('storage',sync)
    },[])
    const setTheme=(key:Theme)=>{
        apply(key)
        try {
            localStorage.setItem(THEME_KEY,key)
            setUnsaved(false)
        } catch {
            setUnsaved(true)
        }
    }
    return <ThemeContext.Provider value={{theme,setTheme,unsaved}}>{children}</ThemeContext.Provider>
}

export const useTheme=()=>{
    const value=useContext(ThemeContext)
    if (!value) throw new Error('ThemeProvider required')
    return value
}
