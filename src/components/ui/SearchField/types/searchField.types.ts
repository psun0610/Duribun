import type { InputProps } from '../../Field'

export type SearchFieldProps = Omit<InputProps,'type'> & {'aria-label':string}
