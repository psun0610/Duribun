import { useRef } from 'react'
import { Plus } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { Skeleton } from './Skeleton'
import type { PhotoAddButtonProps } from './types/photoAddButton.types'
import styles from './Journal.module.scss'
import tile from './RegistrationPhotos.module.scss'
import s from './Memory.module.scss'

export function PhotoAddButton({picker,variant,busy,disabled,onChange,trigger,errorId,invalid}:PhotoAddButtonProps) {
    const field = useRef<HTMLInputElement>(null)
    const hidden = variant!=='overlay'
    const input = <Input ref={variant==="tile" ? field : picker ?? field} type="file" multiple hidden={hidden} aria-label={hidden?'사진 선택':'사진 추가'}
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        disabled={disabled} aria-invalid={invalid} aria-describedby={errorId} onChange={onChange}/>
    if (variant==='action') return <>
        <Button type="button" variant="ghost" disabled={disabled} onClick={()=>(picker??field).current?.click()}>
            <Plus size={16} aria-hidden/>사진 추가
        </Button>
        {input}
    </>
    if (hidden) return <>
        <Button ref={trigger} variant="neutral" className={tile.tile} aria-label="사진 추가"
            aria-describedby={errorId} disabled={disabled} isLoading={busy} onClick={()=>field.current?.click()}>
            {!busy && <Plus size={22} aria-hidden/>}
        </Button>
        {input}
    </>
    return <label className={styles.upload}>
        {busy ? <Skeleton variant="image"/> : <span className={s.addPhoto} aria-hidden="true">
            <svg className={s.addBorder} width="100%" height="100%" fill="none">
                <rect x="1.25" y="1.25" width="100%" height="100%" rx="13" />
            </svg>
            <svg className={s.addIcon} viewBox="0 0 48 44" width="48" height="44" fill="none">
                <rect x="5" y="5" width="29" height="29" rx="6" transform="rotate(-12 19.5 19.5)" fill="var(--primary-tint)" stroke="currentColor" strokeWidth="2.2"/>
                <g stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round">
                    <rect x="10" y="9" width="30" height="28" rx="6" fill="white"/>
                    <path d="m11 30 8-8a2 2 0 0 1 2.8 0l5 5 3-3a2 2 0 0 1 2.8 0l6.5 6.5"/>
                </g>
                <circle cx="30.5" cy="17.5" r="2.8" fill="currentColor"/>
                <circle cx="37" cy="33" r="10" fill="var(--primary)" stroke="white" strokeWidth="2"/>
                <path d="M37 28.7v8.6m-4.3-4.3h8.6" stroke="white" strokeLinecap="round" strokeWidth="2.3"/>
            </svg>
            사진 추가
        </span>}
        {input}
    </label>
}
