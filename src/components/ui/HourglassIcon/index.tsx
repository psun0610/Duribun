export interface HourglassIconProps {
    label?:string
    className?:string
    size?:number
}

export function HourglassIcon({label,className,size=16}:HourglassIconProps) {
    return <svg className={className} width={size} height={size} role={label ? "img" : undefined} aria-hidden={label ? undefined : true} aria-label={label} viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2.5h12q1 0 1 1c0 4.7-3.2 6.7-5.1 8.5C15.8 13.8 19 15.8 19 20.5q0 1-1 1H6q-1 0-1-1c0-4.7 3.2-6.7 5.1-8.5C8.2 10.2 5 8.2 5 3.5q0-1 1-1Z"/>
        <path d="M9 17.8Q12 14 15 17.8"/>
    </svg>
}
