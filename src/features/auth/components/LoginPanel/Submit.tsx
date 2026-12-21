'use client'

import type { ComponentProps } from 'react'
import { useFormStatus } from 'react-dom'

export const Submit = ({children, ...props}: ComponentProps<'button'>) => {
    const {pending} = useFormStatus()
    return <button {...props} type="submit" disabled={pending} aria-busy={pending}>
        {children}
    </button>
}
