'use client'

import Image, { type ImageProps } from 'next/image'
import { type ReactNode, useState } from 'react'

import { Skeleton } from './Skeleton'

type Props = ImageProps & { hold?: boolean; fallback?: ReactNode }

const PendingImage = ({alt,onLoad,onError,hold,fallback,...props}:Props) => {
    const [isLoading,setLoading] = useState(true)
    const [failed,setFailed] = useState(false)
    if(failed && fallback!==undefined) return <>{fallback}</>
    return <>
        <Image {...props} alt={alt} style={hold ? {...props.style, opacity:0} : props.style}
            onLoad={event => { setLoading(false); onLoad?.(event) }}
            onError={event => { setLoading(false); setFailed(true); onError?.(event) }}/>
        {(hold || isLoading) && <Skeleton variant="image"/>}
    </>
}

export const SkeletonImage = (props:Props) => {
    const {src} = props
    const key = typeof src==='string' ? src : 'default' in src ? src.default.src : src.src
    return <PendingImage key={key} {...props}/>
}
