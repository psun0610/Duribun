import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Place } from '../../types'

type Hint = Pick<Place,'providerId'|'version'|'category'>
const Hints=createContext<{items:Map<string,Hint>; remember:(place:Place)=>void}|null>(null)

export function pictureCategory(place:Place,hint?:Hint) {
    return place.category==='pending' && place.autoCategory && !place.categoryDeferred &&
        place.providerId && hint?.providerId===place.providerId && hint.version===place.version
        ? hint.category : place.category
}

// Display only. Never feed temporary hints into filters, review forms or snapshots.
export function SessionArtwork({children}:{children:ReactNode}) {
    const [items,setItems]=useState(()=>new Map<string,Hint>())
    const [remember]=useState(()=> (place:Place)=>{
        const {id,providerId,version,category}=place
        if (!providerId || !place.autoCategory || place.categoryDeferred || place.live!=='found' || category==='pending') return
        setItems(previous=>{
            const old=previous.get(id)
            if (old?.providerId===providerId && old.version===version && old.category===category) return previous
            return new Map(previous).set(id,{providerId,version,category})
        })
    })
    return <Hints.Provider value={{items,remember}}>{children}</Hints.Provider>
}

export function useResolvedPicture(place?:Place) {
    const remember=useContext(Hints)?.remember
    useEffect(()=>{if (place) remember?.(place)},[remember,place])
}

export function usePictureCategory(place:Place) {
    return pictureCategory(place,useContext(Hints)?.items.get(place.id))
}
