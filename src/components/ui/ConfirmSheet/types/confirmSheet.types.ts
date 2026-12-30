export interface ConfirmSheetProps {
    title: string
    description: string
    confirmLabel: string
    cancelLabel?: string
    busy?: boolean
    error?: string
    close: () => void
    onConfirm: () => void
}
