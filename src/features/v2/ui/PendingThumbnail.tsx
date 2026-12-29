import { useEffect, useState } from 'react'

import { Skeleton } from './Skeleton'
import { SkeletonImage } from './SkeletonImage'

// Object URLs belong to this view. Restored drafts provide Files, never stale URLs.
export const PendingThumbnail = ({ file, index }: {file: File; index: number}) => {
    const [src, setSrc] = useState('')
    useEffect(() => {
        const url = URL.createObjectURL(file)
        const frame = requestAnimationFrame(() => setSrc(url))
        return () => {
            cancelAnimationFrame(frame)
            URL.revokeObjectURL(url)
        }
    }, [file])
    return src
        ? <SkeletonImage src={src} width={120} height={120} unoptimized alt={'새 사진 ' + (index + 1)} />
        : <Skeleton variant="image" />
}
