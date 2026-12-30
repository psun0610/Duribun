import { Button } from '../Button'
import type { ErrorStateProps } from './types/errorState.types'

export function ErrorState({message, retry, label='다시 시도하기', variant='neutral'}:ErrorStateProps) {
    return <>
        <p role="alert">{message}</p>
        {retry && <Button variant={variant} onClick={retry}>{label}</Button>}
    </>
}
