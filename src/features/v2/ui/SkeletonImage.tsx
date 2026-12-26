'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'

import { Skeleton } from './Skeleton'

const PendingImage = ({alt,onLoad,onError,...props}:ImageProps) => {
    const [isLoading,setLoading] = useState(true)
    return <>
        <Image {...props} alt={alt}
            onLoad={event => { setLoading(false); onLoad?.(event) }}
            onError={event => { setLoading(false); onError?.(event) }}/>
        {isLoading && <Skeleton variant="image"/>}
    </>
}

export const SkeletonImage = (props:ImageProps) => {
    const {src} = props
    const key = typeof src==='string' ? src : 'default' in src ? src.default.src : src.src
    return <PendingImage key={key} {...props}/>
}
