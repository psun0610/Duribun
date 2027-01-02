import { Hourglass } from 'lucide-react'

export function PendingReview({label,className,size}:{label?:string;className?:string;size?:number}) {
    return <Hourglass className={className} size={size} strokeWidth={1.7} role={label?"img":undefined} aria-label={label} aria-hidden={label?undefined:true}/>
}
