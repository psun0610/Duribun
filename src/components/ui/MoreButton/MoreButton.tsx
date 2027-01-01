import { Ellipsis } from 'lucide-react'
import { Button } from '../Button'
import type { MoreButtonProps } from './types/moreButton.types'

export function MoreButton({iconSize=20, variant='neutral', ...props}:MoreButtonProps) {
    return <Button size="icon" variant={variant} {...props}><Ellipsis size={iconSize} aria-hidden/></Button>
}
