import { ACCESSORIES } from '../const/wardrobe.const'
import { required, type Growth } from '../pet/const/rewards.const'
import type { Draft, Section } from '../types/wardrobe.types'

export function currentOutfit({item,pose,reaction='heart',revision}:Growth):Draft {
    return {item,pose,reaction,revision}
}

export function differs(a:Draft,b:Draft) {
    return a.item!==b.item || a.pose!==b.pose || a.reaction!==b.reaction
}

export const collection = (section:Section, growth:Growth) => {
    if (section === '쓰다듬기') return []
    if (section === '무료 보상') return ACCESSORIES
    const owned = ACCESSORIES.filter(id=>!required(id,growth))
    if (section === '내 소품') return owned
    const future = ACCESSORIES.filter(id=>required(id,growth))
    // Lead with the next reward and newly earned items without shifting the grid on preview.
    return [...future.slice(0,1), ...owned.reverse(), ...future.slice(1)]
}
