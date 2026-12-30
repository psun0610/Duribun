import styles from './Skeleton.module.scss'

type Props = {
    className?: string
    label?: string
    part?: string
}

// Only the layout belongs to callers. Paint and timing live here.
export function Skeleton({className,label,part}:Props) {
    return <i data-bone="" data-skeleton={part} className={className ? styles.block+' '+className : styles.block}
        role={label ? 'progressbar' : undefined} aria-label={label} aria-hidden={label ? undefined : true}/>
}
