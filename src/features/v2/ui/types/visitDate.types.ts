export interface VisitDateProps {
    value: string | null
    restore?: string
    change: (value:string | null) => void
}

export interface VisitTimeProps {
    time: string
    change: (value:string) => void
    disabled?: boolean
    label?: string
}

export interface VisitDateTimeProps extends VisitDateProps, Pick<VisitTimeProps,'time'|'label'> {
    onTime: VisitTimeProps['change']
}
