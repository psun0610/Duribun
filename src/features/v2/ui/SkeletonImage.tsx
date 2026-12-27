'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'

import { Skeleton } from './Skeleton'

type Props = ImageProps & { hold?: boolean }

const PendingImage = ({alt,onLoad,onError,hold,...props}:Props) => {
    const [isLoading,setLoading] = useState(true)
    return <>
        <Image {...props} alt={alt} style={hold ? {...props.style, opacity:0} : props.style}
            onLoad={event => { setLoading(false); onLoad?.(event) }}
            onError={event => { setLoading(false); onError?.(event) }}/>
        {(hold || isLoading) && <Skeleton variant="image"/>}
    </>
}

export const SkeletonImage = (props:Props) => {
    const {src} = props
    const key = typeof src==='string' ? src : 'default' in src ? src.default.src : src.src
    return <PendingImage key={key} {...props}/>
}
