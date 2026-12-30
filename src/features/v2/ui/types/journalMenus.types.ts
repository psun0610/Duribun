import type { Sheet } from './ui.types'

export interface AddPlaceMenuProps {
    choose?: (choice:'visited'|'candidate')=>void
}

export interface AccountLinksProps {
    open?: (sheet:Sheet)=>void
}
