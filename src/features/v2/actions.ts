'use server'

import { getServerUser } from '@/lib/supabase/server'
import { persistAvatar } from './avatar/privateAvatar'
import { validPreferences } from '@/features/profile/preferences'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import { failure, gateway, isId } from './gateway'
import { isVerified } from './kakao'
import { searchAddresses, pinAddress, addressLocation, livePlaces, maxKeywordPage, searchKakao } from './live'
import { REGION_NAMES } from './ui/const/map.const'
import { province } from './ui/utils/map.utils'
import { savePart } from './photos'
import { actions, careActions, petReactions, roomItems, type Action, type Input, type Pin, type Result } from './types'

type Session = NonNullable<Awaited<ReturnType<typeof gateway>>>

const version = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2147483647

function growthInput(action: 'equip' | 'snack', input: Input): Input | undefined {
    const { requestId, coupleId, revision, item, pose, reaction, outfitVersion, kind, date, roundId, combo } = input
    if (!isId(coupleId) || !version(revision)) return
    const fields: Input = { requestId, coupleId, revision }
    if (action === 'equip') {
        if (input.pet !== undefined) {
            const pet = input.pet as {name?:unknown; species?:unknown} | null
            if (!pet || typeof pet.name !== 'string' || !pet.name.trim() || [...pet.name.trim()].length > 10 ||
                typeof pet.species !== 'string' || !['dog','cat','hamster','bear','mochi'].includes(pet.species)) return
            fields.pet = {name:pet.name.trim(), species:pet.species}
        }
        if (typeof item !== 'string' || typeof pose !== 'string' ||
            !['none', 'cherry', 'clover', 'sticker', 'tiara', ...roomItems].includes(item) ||
            !['none', 'wave', 'special'].includes(pose)) return
        if (reaction !== undefined) {
            if (!petReactions.some(value => value === reaction)) return
            fields.reaction = reaction
        }
        if (outfitVersion !== undefined) {
            if (!version(outfitVersion)) return
            fields.outfitVersion = outfitVersion
        }
        return { ...fields, item, pose }
    }
    if (!careActions.some(value => value === kind) || !version(date)) return
    if (kind === 'gift') {
        if (item !== 'pudding' && item !== 'crown') return
        fields.item = item
    }
    if (kind === 'play' || kind === 'catch') {
        if (!isId(roundId)) return
        fields.roundId = roundId
        if (kind === 'catch') {
            if (typeof combo !== 'number' || !Number.isInteger(combo) || combo < 10 || combo > 10000) return
            fields.combo = combo
        }
    }
    return { ...fields, kind, date }
}

async function active(db: Session) {
    const state = await db.call('state')
    return !state.ok ? state : state.status !== 'active' ? failure('locked') : undefined
}

export async function addressesV2(query:string,region:string):Promise<Result>{
    try{
        if(typeof query!=='string' || typeof region!=='string' || !region || query.length>150 ||
            province(query)!==region || !query.trim().includes(' '))return failure('invalid')
        const db=await gateway()
        if(!db)return failure('unauthorized')
        return await active(db) ?? await searchAddresses(query.trim(),region)
    }catch{return failure()}
}

export async function reverseV2(pin:Pin):Promise<Result>{
    try {
        if(!pin || typeof pin.latitude!=='number' || typeof pin.longitude!=='number')return failure('invalid')
        const db=await gateway()
        if(!db)return failure('unauthorized')
        return await active(db) ?? await pinAddress(pin)
    }catch{return failure()}
}

export async function locateV2(input: { address:string }): Promise<Result> {
    try {
        if (typeof input?.address !== 'string' || input.address.length > 150) return failure('invalid')
        const db = await gateway()
        if (!db) return failure('unauthorized')
        return await active(db) ?? await addressLocation(input.address.trim())
    } catch {
        return failure()
    }
}

async function providerPhoto(db: Session) {
    const user = await getServerUser(db.client)
    if (!user || user.id !== db.uid) return
    const { avatarUrl } = getProfileInitialValues({
        profile: null, appMetadata: user.app_metadata,
        userMetadata: user.user_metadata, userEmail: user.email ?? null,
    })
    if (avatarUrl?.startsWith('https://')) return avatarUrl
}

export async function runV2(action: Action, input: Input = {}, known: string[] = []): Promise<Result> {
    try {
        const crop=action==='profile' ? input?.cropped : undefined
        if (crop!==undefined) input={...input,cropped:undefined}
        if (!actions.includes(action) || !input || typeof input !== 'object' ||
            Array.isArray(input) || JSON.stringify(input).length > 16384) return failure('invalid')
        const read = ['state', 'list', 'detail', 'match'].includes(action)
        if (!read && !isId(input.requestId)) return failure('invalid')
        if (action === 'equip' || action === 'snack') {
            const fields = growthInput(action, input)
            if (!fields) return failure('invalid')
            input = fields
        }
        if ('photoConsents' in input) {
            const choices = input.photoConsents
            if (action === 'updatePlace' && (!isId(input.id) || !version(input.version) ||
                ('photoId' in input && !isId(input.photoId)))) return failure('invalid')
            if ((action !== 'review' && action !== 'updatePlace') || !choices || typeof choices !== 'object' || Array.isArray(choices) ||
                Object.keys(choices).length > 10 ||
                Object.entries(choices).some(([id, value]) => !isId(id) || typeof value !== 'boolean')) {
                return failure('invalid')
            }
        }
        if (action === 'setCover' || action === 'orderPhotos') {
            const { requestId, id, photoId, photoIds, version } = input
            if (!isId(id) || typeof version !== 'number' ||
                !Number.isInteger(version) || version < 1 || version > 2147483647) return failure('invalid')
            if (action === 'setCover') {
                if (!isId(photoId)) return failure('invalid')
                input = { requestId, id, photoId, version }
            } else {
                if (!Array.isArray(photoIds) || !photoIds.length || !photoIds.every(isId) ||
                    new Set(photoIds).size !== photoIds.length) return failure('invalid')
                input = { requestId, id, photoIds, version }
            }
        }
        const db = await gateway()
        if (!db) return failure('unauthorized')
        if (action === 'state') {
            const [result, avatar] = await Promise.all([
                db.call(action),
                providerPhoto(db).catch(() => undefined),
            ])
            if (result.ok && result.status === 'active') {
                result.providerAvatar = avatar
            }
            return result
        }
        if (action === 'profile') {
            const { displayName, avatar, requestId } = input
            if (typeof displayName !== 'string' || !displayName.trim() ||
                Array.from(displayName.trim()).length > 20) return failure('invalid')
            const fields: Input = { displayName: displayName.trim(), requestId }
            if ('reviewPreferences' in input) {
                if (!validPreferences(input.reviewPreferences)) return failure('invalid')
                fields.reviewPreferences=input.reviewPreferences
            }
            if (crop!==undefined) {
                if (input.owner!==db.uid || avatar!=='keep' || typeof crop!=='string') return failure('invalid')
                const receipt=await db.call('receipt',{requestId})
                if (!receipt.ok || receipt.result) return receipt.result ?? receipt
                let result:Result=failure()
                const saved=await persistAvatar(db.uid,crop,async avatarUrl=>{
                    result=await db.call('profile',{...fields,avatarUrl})
                    return result.ok
                })
                return saved || !result.ok ? result : failure()
            }
            if (avatar === 'default') fields.avatarUrl = null
            else if (avatar === 'provider') {
                fields.avatarUrl = await providerPhoto(db)
                if (!fields.avatarUrl) return failure()
            } else if (avatar !== 'keep') return failure('invalid')
            return db.call(action, fields)
        }
        if (action === 'receipt') input = { requestId: input.requestId }
        if (action === 'register' && 'revisitId' in input) {
            const {requestId,kind,revisitId,version:revision,date,visitTime,memo}=input
            if (kind!=='visited' || !isId(revisitId) || !version(revision) ||
                (date!==null && (typeof date!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))) ||
                (visitTime!==undefined && (!date || typeof visitTime!=='string' ||
                    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(visitTime))) ||
                (memo!==undefined && (typeof memo!=='string' || [...memo.trim()].length>200))) return failure('invalid')
            input={requestId,kind,revisitId,version:revision,date,visitTime,memo}
        } else if (action === 'register') {
            const { requestId, kind, category, memo, providerId, name, address, query } = input
            const { userPlaceName, userRegionCode, visitTime } = input
            const authored = 'userPlaceName' in input || 'userRegionCode' in input || 'visitTime' in input
            if (authored && (typeof userPlaceName !== 'string' || !userPlaceName ||
                userPlaceName.trim() !== userPlaceName || userPlaceName.length > 80 ||
                typeof userRegionCode !== 'string' || !REGION_NAMES.includes(userRegionCode) ||
                (visitTime !== undefined && (kind !== 'visited' || typeof visitTime !== 'string' ||
                    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(visitTime))))) return failure('invalid')
            const deferred = authored && category === 'pending'
            const automatic = input.autoCategory === true
            if ('autoCategory' in input && (!automatic || !providerId || 'category' in input)) return failure('invalid')
            if (input.pin != null || (memo !== undefined && (typeof memo !== 'string' || [...memo.trim()].length > 200)) ||
                (input.date != null && typeof input.date !== 'string') ||
                (kind !== 'visited' && kind !== 'candidate') ||
                (!automatic && !deferred && category !== 'cafe' && category !== 'restaurant' && category !== 'activity')) return failure('invalid')
            const fields = {
                requestId, kind, ...(automatic ? {autoCategory:true} : {category}), memo,
                ...('date' in input ? { date: input.date } : {}),
                ...(authored ? {userPlaceName, userRegionCode} : {}),
                ...(visitTime !== undefined ? {visitTime} : {}),
            }
            if (providerId != null || 'token' in input) {
                // The signature binds the typed query to the selected result, not the
                // user's independent review rubric. No provider response goes to RPC.
                if (typeof query !== 'string' || !query.trim() || query.length > 80 ||
                    typeof providerId !== 'string' || !/^\d+$/.test(providerId) ||
                    !isVerified(automatic || deferred ? {...input,category:null} : input) ||
                    (authored && (query !== query.trim() ||
                        province(String(input.roadAddress || address)) !== userRegionCode))) {
                    return failure('invalid')
                }
                // Omit the legacy placeholders on the new contract. An older RPC
                // must reject this write instead of silently losing the title.
                input = authored ? { ...fields, providerId, liveQuery:query } :
                    { ...fields, providerId, userName:'카카오맵 장소', userAddress:'미상', liveQuery:query }
            } else {
                if (typeof name !== 'string' || !name.trim() || name.length > 80 ||
                    typeof address !== 'string' || address.length > 150 ||
                    (authored && (name !== userPlaceName || province(address) !== userRegionCode))) {
                    return failure('invalid')
                }
                if (authored && input.resolved === false && address === userRegionCode) {
                    input = { ...fields, address }
                } else {
                    if (input.resolved !== true) return failure('invalid')
                    const result = await active(db) ?? await addressLocation(address.trim())
                    if (!result.ok) return result
                    input = { ...fields, ...(!authored ? {name:name.trim()} : {}),
                        address:address.trim(), liveQuery:address.trim() }
                }
            }
        }
        const locationId = action === 'detail' && input.location === true && isId(input.id) ? input.id : undefined
        if (action === 'detail' && 'location' in input) {
            if (!isId(input.id) || typeof input.location !== 'boolean') return failure('invalid')
            input = {id:input.id}
        }
        const result = await db.call(action, input)
        if (locationId && result.ok && result.place?.id !== locationId) return failure('conflict')
        if (result.ok && (action === 'list' || action === 'detail')) {
            const ids = Array.isArray(known) ? known.slice(0,500).filter(isId) : []
            return await livePlaces(result, new Set(ids), locationId)
        }
        if (!read && action !== 'receipt' && result.error === 'unavailable') {
            const receipt = await db.call('receipt', { requestId: input.requestId })
            return receipt.result ?? result
        }
        return result
    } catch {
        return failure()
    }
}

export async function searchV2(query: string, page = 1): Promise<Result> {
    if (typeof query !== 'string' || !query.trim() || query.length > 80 ||
        !Number.isInteger(page) || page < 1 || page > maxKeywordPage) return failure('invalid')
    try {
        const db = await gateway()
        if (!db) return failure('unauthorized')
        const result = await active(db) ?? await searchKakao(query.trim(), page)
        const hits = result.hits
        if (!hits?.length) return result
        const matches = await db.call('match', { providerIds: hits.map(hit => hit.providerId) })
        return matches.ok ? { ...matches, ...result } : matches
    } catch {
        return failure()
    }
}

export async function uploadPart(data: FormData, part: number, parts: number): Promise<Result> {
    try {
        return await savePart(data, part, parts)
    } catch {
        return failure()
    }
}
