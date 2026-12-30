import { useRef } from 'react'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import type { InviteCodeProps } from '../types/invite.types'
import styles from './InviteCode.module.scss'

export function InviteCode({code,label,disabled,notify}:InviteCodeProps) {
    const field=useRef<HTMLInputElement>(null)
    const copy=async()=>{
        if (!code || disabled) return
        try {
            await navigator.clipboard.writeText(code)
            notify('코드를 복사했어요.')
        } catch {
            field.current?.focus()
            field.current?.select()
            notify('코드를 길게 눌러 직접 복사해 주세요.')
        }
    }
    return <div className={styles.invite}>
        <Input ref={field} readOnly aria-label={label} value={code} onClick={copy}/>
        <Button variant="ghost" aria-label={label+' 복사'} disabled={disabled || !code} onClick={copy}>
            <Copy size={20} aria-hidden/>
        </Button>
    </div>
}
