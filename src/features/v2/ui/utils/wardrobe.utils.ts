import { ACCESSORIES } from '../const/wardrobe.const'
import { required, type Growth } from '../pet/const/rewards.const'
import type { Section } from '../types/wardrobe.types'

export const collection = (section:Section, growth:Growth) => {
    if (section === '무료 보상') return ACCESSORIES
    const owned = ACCESSORIES.filter(id=>!required(id,growth))
    if (section === '내 소품') return owned
    const future = ACCESSORIES.filter(id=>required(id,growth))
    // Lead with the next reward and newly earned items without shifting the grid on preview.
    return [...future.slice(0,1), ...owned.reverse(), ...future.slice(1)]
}
