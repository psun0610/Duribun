import { Textarea } from '@/components/ui/Field'
import { useLayoutEffect, useRef } from 'react'
import { COMMENT_LIMIT } from './utils/writer.utils'
import type { ReviewCommentProps } from './types/reviewFields.types'
import s from './Memory.module.scss'
import w from './Writer.module.scss'

function fit(field:HTMLTextAreaElement) {
    if (!field.clientWidth) return
    field.style.height='auto'
    field.style.height=field.scrollHeight+(field.offsetHeight-field.clientHeight)+'px'
}

export function ReviewComment({value,count,change}:ReviewCommentProps) {
    const field=useRef<HTMLTextAreaElement>(null)
    const composing=useRef(false)
    useLayoutEffect(()=>{
        if (field.current) fit(field.current)
    },[value])
    useLayoutEffect(()=>{
        const el=field.current
        if (!el) return
        let width=el.clientWidth
        let frame = 0
        const observer=new ResizeObserver(()=>{
            if (width===el.clientWidth) return
            width=el.clientWidth
            // Changing the observed height synchronously can loop in WebKit.
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(() => fit(el))
        })
        observer.observe(el)
        return () => {
            observer.disconnect()
            cancelAnimationFrame(frame)
        }
    },[])
    const update=(next:string)=>{
        // Do not interrupt a Korean syllable while it is being composed.
        change?.(composing.current ? next : Array.from(next).slice(0,COMMENT_LIMIT).join(''))
    }
    return <>
        <div className={s.between}><h3 id="line-label"><label htmlFor="line">한 줄 후기</label></h3>
            <small id="line-count">{count} / {COMMENT_LIMIT}</small>
        </div>
        <Textarea disabled={!change} ref={field} className={w.comment} id="line" rows={2} value={value} placeholder="기억에 남는 순간이 있나요?"
            aria-labelledby="line-label" aria-describedby="line-count"
            autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
            onCompositionStart={()=>{composing.current=true}}
            onCompositionEnd={event=>{composing.current=false;update(event.currentTarget.value)}}
            onChange={event=>update(event.currentTarget.value)}/>
    </>
}
