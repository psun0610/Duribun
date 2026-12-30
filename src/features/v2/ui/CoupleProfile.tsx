import { Avatar } from '@/components/ui'
import { Heart } from 'lucide-react'
import type { CoupleProfileProps } from './types/coupleProfile.types'

export function CoupleProfile({people, size, heartSize, className}:CoupleProfileProps) {
    return <div className={className}>
        {people.map((person,index)=><div key={index}>
            <Avatar src={person?.avatarUrl} name={person?.displayName ?? ''} size={size}/>
            <b>{person?.displayName}</b>
        </div>)}
        <Heart size={heartSize} fill="currentColor" aria-hidden/>
    </div>
}
