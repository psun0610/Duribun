import { Star } from 'lucide-react'
import s from './ReviewScore.module.scss'

export function ReviewScore({value,comment,wrap=false}:{value?:number|null;comment?:string|null;wrap?:boolean}){
    return <span className={s.line} data-wrap={wrap || undefined}>
        {value!=null && <span className={s.value} aria-label={value.toFixed(1)+'점'} role="img">
            <Star aria-hidden/>{value.toFixed(1)}
        </span>}
        {comment?.trim() && <span className={s.comment}>{comment}</span>}
    </span>
}
