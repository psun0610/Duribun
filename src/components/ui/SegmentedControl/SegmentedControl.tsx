import { Button } from '../Button'
import type { SegmentedControlProps } from './types/segmentedControl.types'
import styles from './SegmentedControl.module.scss'

export const SegmentedControl = <T extends string | number,>({
    ariaLabel, className, onChange, options, value, variant='default',
    disabled, onOptionKeyDown, children, ...group
}: SegmentedControlProps<T>) => {
    const standard = variant==='default'
    const classes = [standard && styles.control,className].filter(Boolean).join(' ')
    return <div {...group} aria-label={ariaLabel} className={classes || undefined} role="group">
        {options.map((option,index) => {
            const active = option.value===value
            return <Button size="text" variant={variant==='neutral'?'neutral':'custom'} key={option.value}
                data-value={option.value} aria-label={option.ariaLabel} aria-pressed={active}
                className={standard ? [styles.item,active && styles.active].filter(Boolean).join(' ') : undefined}
                type="button" disabled={disabled} onClick={()=>onChange(option.value)}
                onKeyDown={onOptionKeyDown && (event=>onOptionKeyDown(event,index))}>
                {option.icon}
                {standard ? <span>{option.label}</span> : option.label}
            </Button>
        })}
        {children}
    </div>
}
