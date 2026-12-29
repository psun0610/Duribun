import type { Category, Hit } from '../../types'
import { REGION_NAMES } from '../const/map.const'
import { province } from './map.utils'
import { suggestedCategory } from './registration.utils'

export type PlaceEntry = { region: string; name: string }
export type PlaceChoice = { hit: Hit; query: string; inputKey:string } | { address: string; resolved: boolean }
export type ManualCategory = Category | 'pending'

export const keyword = (entry:PlaceEntry) => entry.region + ' ' + entry.name.trim()

export function validEntry(entry:PlaceEntry) {
    return REGION_NAMES.includes(entry.region) && !!entry.name.trim() && entry.name.length <= 80
}

export function manualAddress(region:string, value:string) {
    const address = value.trim()
    if (!address) return region
    return province(address) ? address : region + ' ' + address
}

export function placeInput(entry:PlaceEntry, choice:PlaceChoice, manual?:ManualCategory) {
    if (!validEntry(entry)) return
    const identity = {userPlaceName:entry.name.trim(), userRegionCode:entry.region}
    if ('hit' in choice) {
        const {query,hit,inputKey} = choice
        if (inputKey !== keyword(entry) || !query || query.trim()!==query || query.length > 80 ||
            province(hit.roadAddress || hit.address) !== entry.region) return
        return {
            ...identity, query, token:hit.token, providerId:hit.providerId, providerUrl:hit.providerUrl,
            name:hit.name, address:hit.address, roadAddress:hit.roadAddress, categoryHint:hit.categoryHint,
            ...(manual ? {category:manual} : {autoCategory:true}),
        }
    }
    if (province(choice.address) !== entry.region || choice.address.length > 150 ||
        (!choice.resolved && choice.address !== entry.region)) return
    return {...identity, ...choice, name:identity.userPlaceName, category:manual ?? 'pending'}
}

export function displayedCategory(hit?:Hit, manual?:ManualCategory):ManualCategory {
    return manual ?? (hit && suggestedCategory(hit)) ?? 'pending'
}
