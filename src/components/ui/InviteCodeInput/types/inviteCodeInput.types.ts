import type { InputProps } from '../../Field'

export interface InviteCodeInputProps extends Omit<InputProps,'value'|'type'|'onSelect'|'unstyled'> {
    value: string
}
