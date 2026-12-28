import type { Session } from '../types/ui.types'

export function petName({growth,pair}:Session['state']):string {
    return growth?.pet?.name.trim() || (pair?.pet?.accepted && pair.pet.name.trim()) || '두리'
}
