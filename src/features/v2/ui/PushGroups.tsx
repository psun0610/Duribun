import { Button } from '@/components/ui/Button'
import { Skeleton } from './Skeleton'
import type { PushGroupsProps } from './types/pushGroups.types'
import { PUSH_GROUPS } from './const/push.const'

export function PushGroups({active=[],disabled,change}:PushGroupsProps) {
    return <>
        {PUSH_GROUPS.map(({title, options}) => <fieldset key={title} disabled={disabled || !change}>
            <legend>{title}</legend>
            {options.map(([kind, label, Icon, desc]) => {
                const selected = active.includes(kind)
                const toggle = () => change?.(selected ? active.filter(n => n !== kind) : [...active, kind])
                return <Button variant="neutral" type="button" key={kind} role="switch" aria-checked={selected} aria-busy={!change || undefined}
                    aria-label={label} aria-describedby={'push-desc-'+kind} onClick={toggle}>
                    <Icon aria-hidden size={19}/>
                    <span>{label}<small id={'push-desc-'+kind}>{desc}</small></span>
                    {change ? <i aria-hidden/> : <Skeleton variant="action"/>}
                </Button>
            })}
        </fieldset>)}
    </>
}
