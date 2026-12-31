import type { ChangeEventHandler, Ref } from 'react'

export interface PhotoAddButtonProps {
    variant: 'overlay' | 'tile'
    busy: boolean
    disabled: boolean
    onChange: ChangeEventHandler<HTMLInputElement>
    picker?: React.RefObject<HTMLInputElement|null>
    trigger?: Ref<HTMLButtonElement>
    errorId?: string
    invalid?: boolean
}
