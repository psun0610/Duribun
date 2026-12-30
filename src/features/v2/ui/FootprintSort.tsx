import { Button } from '@/components/ui/Button'
import { useRef, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import type { ListFilterButtonProps } from './types/ui.types'
import { type Order, orderNames } from './utils/footprintSort'
import s from './FootprintSort.module.scss'

interface Props<T extends string> {
    scope: string
    order: T
    setOrder: (order: T) => void
}

export function ListFilterButton({label,accessibleName,open,active,onOpen,ref,pressed}:ListFilterButtonProps) {
    return <Button variant="neutral" ref={ref} className={s.trigger} data-default={!active}
        aria-label={accessibleName ?? label} aria-pressed={pressed} aria-haspopup="dialog" aria-expanded={open}
        onClick={event=>{
            event.currentTarget.focus({preventScroll:true})
            onOpen()
        }}>
        <span aria-live="polite">{label}</span><SlidersHorizontal size={16} strokeWidth={1.9} aria-hidden/>
    </Button>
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
        <ListFilterButton ref={trigger} label={order} accessibleName={scope+' 정렬, '+order}
            active={order!==options[0]} open={open} onOpen={()=>setOpen(true)}/>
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
