import type { Action, Input, Kind, Place, Result } from '../../types'
import { placeFeed } from './placeFeed'
import { locationDemand } from './locationDemand'
import type { PlaceDelta } from '../types/ui.types'
import { mergeDelta } from './placeDelta'

type Display = Pick<Place, 'live'|'name'|'address'|'region'|'latitude'|'longitude'>

// Reuse display fields across authorized snapshots in this visible journal only.
// This map belongs to a single visible Journal instance. No photo, review,
// user query or credential is retained. Never reuse a response across couples.
export function sessionLookup(request: (action:Action, input?:Input, known?:string[]) => Promise<Result>) {
    const visible = new Map<string, { data: Display; suggestion?: Place['category']; until: number }>()
    let scope: {coupleId?:string; userId?:string} | undefined
    let generation = 0
    let stateRead = 0
    const demand = locationDemand()
    // A private marker survives immutable location patches but never leaves this session.
    const owner = Symbol('snapshot')
    let lifetime = new AbortController()
    function clear() {
        visible.clear()
        lifetime.abort()
        lifetime = new AbortController()
        generation++
    }
    function current() {
        const now = Date.now()
        for (const [id,item] of visible) if (item.until <= now) visible.delete(id)
        return new Map(visible)
    }
    function reconcile(result:Result, known:typeof visible) {
        for (const place of result.items ?? (result.place ? [result.place] : [])) {
            const cached = known.get(place.id)
            if (cached && !place.live) {
                Object.assign(place, cached.data)
                // A newly published review overrides any live suggestion from the same session.
                if (place.autoCategory && cached.suggestion) place.category = cached.suggestion
            } else if (place.live && place.live !== 'loading') {
                if (visible.size >= 500) visible.delete(visible.keys().next().value!)
                const { live, name, address, region, latitude, longitude } = place
                visible.set(place.id, {
                    data:{ live, name, address, region, latitude, longitude },
                    suggestion:place.autoCategory ? place.category : undefined,
                    until:live === 'found' && scope ? Infinity : Date.now() + 15000,
                })
            }
        }
        return result
    }
    async function* list(kind:Kind, signal:AbortSignal, change?:PlaceDelta):AsyncGenerator<Result> {
        const start = generation
        const coupleId = scope?.coupleId
        const userId = scope?.userId
        if (!userId || !coupleId) { yield {ok:false,error:'unavailable'}; return }
        const active = AbortSignal.any([signal,lifetime.signal])
        const known = current()
        const pending = new Map<string,Place>()
        const delta = change && Reflect.get(change.base,owner) === start ? change : undefined
        let first = true
        const knownIds = delta ? delta.ids.filter(id=>known.has(id)) : [...known.keys()]
        for await (const result of placeFeed(kind,userId,coupleId,knownIds,active,undefined,delta?.ids)) {
            if (active.aborted || start !== generation) return
            if (!result.ok) {
                if (first && delta && ['conflict','invalid','unavailable'].includes(result.error ?? '')) break
                yield result
                return
            }
            let snapshot = result
            if (first) {
                if (delta && result.order !== undefined) {
                    const merged = mergeDelta(kind,delta,result)
                    if (!merged) break
                    snapshot = merged
                } else if (delta) {
                    if (result.items?.length !== result.total || result.hasMore !== false) break
                    delta.onGap?.()
                }
                Object.assign(snapshot,{[owner]:start})
                first = false
            }
            // Reconcile only the server's rows, never refresh cache lifetimes
            // or mutate rows reused from the prior render.
            reconcile(result,known)
            for (const p of snapshot.items ?? []) {
                if (p.live === 'loading') pending.set(p.id,p)
                else pending.delete(p.id)
            }
            yield snapshot
        }
        if (first && delta && !active.aborted) {
            delta.onGap?.()
            yield* list(kind,signal)
            return
        }
        while (pending.size && !active.aborted) {
            const ids = await demand.next(kind,new Set(pending.keys()),active)
            if (!ids.length || active.aborted) return
            const cache = current()
            const resolved = ids.filter(id=>cache.has(id)).map(id=>({...pending.get(id)!,live:undefined}))
            if (resolved.length) yield reconcile({ok:true,items:resolved},cache)
            const needed = ids.filter(id=>!cache.has(id))
            if (needed.length) {
                for await (const batch of placeFeed(kind,userId,coupleId,[],active,needed)) {
                    if (active.aborted) return
                    if (!batch.ok) { yield batch; return }
                    yield reconcile(batch,cache)
                }
            }
            // A removed record can be absent. Don't spin or resubmit it.
            for (const id of ids) pending.delete(id)
        }
    }
    async function run(action:Action, input?:Input) {
        if (action === 'state') {
            const read = ++stateRead
            const state = await request(action, input)
            if (read !== stateRead || state.error === 'unavailable') return state
            const next = state.ok && state.status === 'active'
                ? {coupleId:state.coupleId,userId:state.self?.id} : undefined
            if (!next || scope?.coupleId !== next.coupleId || scope?.userId !== next.userId) clear()
            scope = next
            return state
        }
        if (action !== 'list' && action !== 'detail') return request(action, input)
        const start = generation
        const known = current()
        const result = await request(action, input, [...known.keys()])
        return start !== generation || !result.ok ? result : reconcile(result,known)
    }
    return { run, list, demand, clear }
}
