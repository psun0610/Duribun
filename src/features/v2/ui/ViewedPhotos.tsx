import { useState, type ReactNode } from 'react'

// Keep only opened photos mounted, scoped to this viewer. Removing a photo or
// leaving the screen releases its element without changing HTTP cache policy.
export function ViewedPhotos<T extends {id:string;path:string}>({photos,current,children}:{
    photos:readonly T[]
    current:T
    children:(photo:T)=>ReactNode
}) {
    const [seen,setSeen]=useState(()=>new Set([current.id]))
    if (!seen.has(current.id)) setSeen(new Set([...seen,current.id]))
    return photos.map(photo=>seen.has(photo.id) && (
        <span key={photo.id} data-viewed-photo="" hidden={photo.id!==current.id}>
            {children(photo)}
        </span>
    ))
}
