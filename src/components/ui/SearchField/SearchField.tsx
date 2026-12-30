import { Input } from '../Field'
import type { SearchFieldProps } from './types/searchField.types'

export const SearchField = (props:SearchFieldProps) => (
    <Input type="search" autoComplete="off" enterKeyHint="search" placeholder={props['aria-label']} {...props}/>
)
