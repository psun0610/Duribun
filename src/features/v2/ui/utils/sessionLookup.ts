import type { Action, Input, Place, Result } from '../../types'

type Display = Pick<Place, 'live'|'name'|'address'|'region'|'latitude'|'longitude'>

// Prevent the journal's 30-second sync from replaying the same searches.
// This map belongs to a single visible Journal instance. No photo, review,
// user query or credential is retained. Never reuse a response across couples.
export function sessionLookup(request: (action:Action, input?:Input, known?:string[]) => Promise<Result>) {
    const visible = new Map<string, { data: Display; suggestion?: Place['category']; until: number }>()
    let scope: string | undefined
    let generation = 0
    function clear() {
        visible.clear()
        generation++
    }
    async function run(action:Action, input?:Input) {
        if (action === 'state') {
            const state = await request(action, input)
            const next = state.ok && state.status === 'active' ? state.coupleId + '/' + state.self?.id : undefined
            if (!next || scope !== next) clear()
            scope = next
            return state
        }
        if (action !== 'list' && action !== 'detail') return request(action, input)
        const start = generation
        const now = Date.now()
        for (const [id,item] of visible) if (item.until <= now) visible.delete(id)
        const known = new Map(visible)
        const result = await request(action, input, [...known.keys()])
        if (start !== generation || !result.ok) return result
        for (const place of result.items ?? (result.place ? [result.place] : [])) {
            const cached = known.get(place.id)
            if (cached && !place.live) {
                Object.assign(place, cached.data)
                // A newly published review overrides any live suggestion from the same session.
                if (place.autoCategory && cached.suggestion) place.category = cached.suggestion
            } else if (place.live) {
                if (visible.size >= 500) visible.delete(visible.keys().next().value!)
                const { live, name, address, region, latitude, longitude } = place
                visible.set(place.id, {
                    data:{ live, name, address, region, latitude, longitude },
                    suggestion:place.autoCategory ? place.category : undefined,
                    until:Date.now() + (live === 'found' ? 180000 : 15000),
                })
            }
        }
        return result
    }
    return { run, clear }
}
