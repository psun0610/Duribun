'use client'

import { Skeleton } from '@/features/v2/ui/Skeleton'
import type { ComponentProps } from 'react'
import { useFormStatus } from 'react-dom'

export const Submit = ({ children, disabled, ...props }: ComponentProps<'button'>) => {
    const { pending, data } = useFormStatus()
    const selected = pending && data?.get('provider') === props.value
    return (
        <button {...props} type="submit" disabled={disabled || pending} aria-busy={selected}>
            {selected ? <Skeleton variant="action" label="로그인 중"/> : children}
        </button>
    )
}
