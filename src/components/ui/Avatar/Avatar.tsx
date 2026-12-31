'use client'

import Image from 'next/image'
import { useState } from 'react'
import type { AvatarProps } from './types/avatar.types'

export function Avatar({name, src, size, imageClassName, className}:AvatarProps) {
    const [failed, setFailed] = useState<string>()
    return <span aria-hidden className={className}>
        {src && src!==failed && (src.startsWith('https://') || src.startsWith('/') || src.startsWith('data:image/jpeg;base64,'))
            ? <Image className={imageClassName} unoptimized src={src} width={size} height={size} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(src)}/>
            : Array.from(name)[0]}
    </span>
}
