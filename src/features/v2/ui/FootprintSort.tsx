import { Button } from '@/components/ui/Button'
import { useRef, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { type Order, orderNames } from './utils/footprintSort'
import s from './FootprintSort.module.scss'

interface Props<T extends string> {
    scope: string
    order: T
    setOrder: (order: T) => void
}

export const FootprintSort = (props: Props<Order>) => <SortButton {...props} options={orderNames}/>

export const SortButton = <T extends string,>({ scope, order, setOrder, options }: Props<T> & { options: readonly T[] }) => {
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
        <Button variant="neutral" ref={trigger} type="button" className={s.trigger} data-default={order === options[0]} aria-label={scope + ' 정렬, ' + order}
            aria-haspopup="dialog" aria-expanded={open} onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                setOpen(true)
            }}>
            <span aria-live="polite">{order}</span><SlidersHorizontal size={16} strokeWidth={1.9} aria-hidden/>
        </Button>
        {open && <BottomSheet title="정렬 기준" className={s.sheet} close={handleClose}>
            <div className={s.options} role="group" aria-label="정렬 기준">
                {options.map(value => <Button variant="neutral" type="button" key={value} aria-pressed={order === value}
                    onClick={event => {
                        changed.current = order !== value
                        setOrder(value)
                        event.currentTarget.closest('dialog')?.dispatchEvent(new Event('cancel', { cancelable: true }))
                    }}>
                    {value}
                    {order === value && <Check size={21} strokeWidth={2.6} aria-hidden/>}
                </Button>)}
            </div>
        </BottomSheet>}
    </>
}
