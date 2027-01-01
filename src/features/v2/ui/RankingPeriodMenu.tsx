import { Button } from '@/components/ui/Button'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CalendarDays, Check, ChevronDown } from 'lucide-react'

import type { RankingPeriodProps } from './types/ranking.types'
import { RANKING_COPY, RANKING_OPTIONS, RANKING_PERIODS } from './const/ranking.const'
import styles from './Ranking.module.scss'

export const RankingPeriodMenu = ({ value, onChange }: RankingPeriodProps) => {
    const [isOpen, setOpen] = useState(false)
    const id = useId()
    const trigger = useRef<HTMLButtonElement>(null)
    const menu = useRef<HTMLDivElement>(null)

    useLayoutEffect(() => {
        if (isOpen) menu.current?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus({ preventScroll: true })
    }, [isOpen])

    useEffect(() => {
        if (!isOpen) return
        const start = window.scrollY
        const handleScroll = () => {
            if (Math.abs(window.scrollY - start) > 3) setOpen(false)
        }
        const handleOutside = (event: MouseEvent) => {
            const target = event.target
            if (!(target instanceof Element) || trigger.current?.contains(target) || menu.current?.contains(target)) return
            setOpen(false)
            // Dismiss over the results without opening the visit under the tap.
            if (!target.closest('[data-ranking-controls]')) {
                event.preventDefault()
                event.stopPropagation()
                trigger.current?.focus({ preventScroll: true })
            }
        }
        window.addEventListener('click', handleOutside, true)
        window.addEventListener('scroll', handleScroll, { passive: true })
        return () => {
            window.removeEventListener('click', handleOutside, true)
            window.removeEventListener('scroll', handleScroll)
        }
    }, [isOpen])

    const handleClose = () => {
        setOpen(false)
        trigger.current?.focus({ preventScroll: true })
    }

    const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
        const { key } = event
        if (!isOpen) {
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                event.preventDefault()
                setOpen(true)
            }
            return
        }
        if (key === 'Escape' || key === 'Tab') {
            if (key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
            }
            handleClose()
            return
        }
        const buttons = Array.from(menu.current?.querySelectorAll('button') ?? [])
        const index = buttons.findIndex(button => button === event.target)
        const count = buttons.length
        const next: Record<string, number> = {
            ArrowDown: (index + 1) % count, ArrowUp: (index + count - 1) % count,
            Home: 0, End: count - 1,
        }
        if (buttons[next[key]]) {
            event.preventDefault()
            buttons[next[key]].focus({ preventScroll: true })
        }
    }

    return <div className={styles.period} onKeyDown={handleKey}>
        <Button size="filter" variant="neutral" className={styles.trigger} ref={trigger} aria-haspopup="menu"
            aria-controls={isOpen ? id : undefined} aria-expanded={isOpen}
            aria-label={'기간 ' + RANKING_PERIODS[value]} onClick={() => setOpen(!isOpen)}>
            <CalendarDays size={16} aria-hidden/>{RANKING_PERIODS[value]}<ChevronDown size={15} aria-hidden/>
        </Button>
        {isOpen && <div id={id} ref={menu} role="menu" className={styles.menu} aria-label={RANKING_COPY.period}>
            {RANKING_OPTIONS.map(option => <Button variant="neutral" key={option} role="menuitemradio" tabIndex={-1}
                aria-checked={value === option} onClick={() => {
                    handleClose()
                    onChange(option)
                }}>
                {RANKING_PERIODS[option]}{value === option && <Check size={17} aria-hidden/>}
            </Button>)}
        </div>}
    </div>
}
