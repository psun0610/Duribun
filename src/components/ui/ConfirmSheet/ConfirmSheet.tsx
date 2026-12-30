import { BottomSheet } from '@/components/ui/BottomSheet'
import { Button } from '../Button'
import type { ConfirmSheetProps } from './types/confirmSheet.types'

export function ConfirmSheet({title, ...props}:ConfirmSheetProps) {
    return <BottomSheet title={title} close={props.close} busy={props.busy}>
        <ConfirmActions {...props}/>
    </BottomSheet>
}

export function ConfirmActions({description, confirmLabel, cancelLabel='취소', busy, error, close, onConfirm}:Omit<ConfirmSheetProps,'title'>) {
    return <>
        <p>{description}</p>
        {error && <p role="alert">{error}</p>}
        <Button variant="neutral" disabled={busy} onClick={close}>{cancelLabel}</Button>
        <Button variant="primary" disabled={busy} onClick={onConfirm}>{confirmLabel}</Button>
    </>
}
