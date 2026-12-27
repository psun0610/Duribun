import { useRef, useState, type ReactNode } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'

import { Modal } from './Modal'
import { type Order, orderNames } from './utils/footprintSort'
import s from './FootprintSort.module.scss'

interface Props {
    children?: ReactNode
    scope: string
    order: Order
    setOrder: (order: Order) => void
}

export const FootprintSort = ({ scope, order, setOrder, children }: Props) => {
    const [open, setOpen] = useState(false)
    const trigger = useRef<HTMLButtonElement>(null)
    const changed = useRef(false)
    const handleClose = () => {
        setOpen(false)
        if (changed.current) {
            changed.current = false
            trigger.current?.parentElement?.scrollIntoView({ block: 'start' })
        }
    }
    return <>
        <button ref={trigger} type="button" className={s.trigger} aria-label={scope + ' 정렬, ' + order}
            aria-haspopup="dialog" aria-expanded={open} onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                setOpen(true)
            }}>
            <span aria-live="polite">{order}</span><SlidersHorizontal size={16} strokeWidth={1.9} aria-hidden/>
        </button>
        {open && <Modal title={children ? '정렬 및 보기' : '정렬 기준'} className={s.sheet} close={handleClose}>
            {children}
            <div className={s.options} role="group" aria-label="정렬 기준">
                {orderNames.map(value => <button type="button" key={value} aria-pressed={order === value}
                    onClick={event => {
                        changed.current = order !== value
                        setOrder(value)
                        event.currentTarget.closest('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }))
                    }}>
                    {value}
                    {order === value && <Check size={21} strokeWidth={2.6} aria-hidden/>}
                </button>)}
            </div>
        </Modal>}
    </>
}
