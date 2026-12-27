import { ACCESSORIES, GIFTS, TRAVEL_ACCESSORIES, TREAT_ACCESSORIES, rewardLabels } from '../const/wardrobe.const'
import { accessoryHint, required, type Growth } from '../pet/const/rewards.const'
import type { Ornament, Pose } from '../pet/const/pet.const'
import type { Draft, Section } from '../types/wardrobe.types'

export function currentOutfit({item,pose,reaction='heart',revision,outfitVersion}:Growth):Draft {
    return {item,pose,reaction,revision:outfitVersion ?? revision}
}

export function differs(a:Draft,b:Draft) {
    return a.item!==b.item || a.pose!==b.pose || a.reaction!==b.reaction
}

export function unclaimed(id:Ornament, growth:Growth) {
    return GIFTS.find(gift=>gift===id && !growth.gifts?.includes(gift))
}

export function unlockLabel(id:Ornament|Pose, growth:Growth, detail=false) {
    const condition=required(id,growth)
    if (!condition) return ''
    if (id==='whiskers' || id==='rice') return detail ? accessoryHint(id,growth) : condition
    const labels:Partial<Record<Ornament|Pose,string>>=rewardLabels
    const label=labels[id] ?? condition
    return detail && label.endsWith('다음') ? label+' 성장 보상' : label
}

export const collection = (section:Section, growth:Growth) => {
    if (section === '쓰다듬기') return []
    const accessories = growth.milkDays === undefined && growth.visitsForRice === undefined && !growth.gifts
        ? ACCESSORIES : [...ACCESSORIES,...TREAT_ACCESSORIES]
    if (section === '무료 보상') return accessories.filter(id=>id!=='pudding' && id!=='crown')
    const owned = accessories.filter(id=>!required(id,growth) && !unclaimed(id,growth))
    // The room API supports travel gear from day one, without a gift claim.
    if (growth.care && growth.gifts) {
        return section === '내 소품' ? [...TRAVEL_ACCESSORIES,...owned] : [...TRAVEL_ACCESSORIES,...GIFTS]
    }
    if (section === '내 소품') return owned
    const future = ACCESSORIES.filter(id=>required(id,growth))
    return [...future.slice(0,1), ...owned.reverse(), ...future.slice(1)]
}
