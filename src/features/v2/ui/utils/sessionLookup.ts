import type { Action, Input, Kind, Place, Result } from '../../types'
import { mergeLocations, placeFeed } from './placeFeed'
import { matchingLocation, pendingLocations } from './pendingLocations'
import { locationDemand } from './locationDemand'
import type { PlaceDelta } from '../types/ui.types'
import { mergeDelta } from './placeDelta'
import { unavailable } from './journal.utils'

type Display = Pick<Place, 'live'|'name'|'address'|'region'|'latitude'|'longitude'>
type TakeVisits = (userId:string,coupleId:string)=>Promise<{snapshot:Result;priority:string[]}|null>
type Warmup = { versions:Map<string,number>; results:Promise<Result[]>; stop:AbortController; reader:AbortSignal }

// Reuse display fields across authorized snapshots in this visible journal only.
// This map belongs to a single visible Journal instance. No photo, review,
// user query or credential is retained. Never reuse a response across couples.
export function sessionLookup(request: (action:Action, input?:Input, known?:string[]) => Promise<Result>, takeVisits?:TakeVisits) {
    const visible = new Map<string, { data: Display; suggestion?: Place['category']; until: number }>()
    let scope: {coupleId?:string; userId?:string} | undefined
    let generation = 0
    let stateRead = 0
    const demand = locationDemand()
    const locations = pendingLocations()
    // A private marker survives immutable location patches but never leaves this session.
    const owner = Symbol('snapshot')
    let lifetime = new AbortController()
    let warmup:Warmup | undefined
    function reset() {
        warmup = undefined
        visible.clear()
        lifetime.abort()
        lifetime = new AbortController()
        generation++
    }
    function clear() {
        takeVisits = undefined
        reset()
    }
    // A subscription refresh replaces the list reader in the same turn. Only
    // the first display-only request may outlive that reader. Hiding or a
    // scope change aborts it immediately via lifetime.
    function retain(job:Warmup, reader:AbortSignal) {
        job.reader = reader
        const abort = () => setTimeout(()=>{
            if (warmup === job && job.reader === reader) {
                warmup = undefined
                job.stop.abort()
            }
        },0)
        reader.addEventListener('abort',abort,{once:true})
        void job.results.then(()=>reader.removeEventListener('abort',abort))
    }
    function startWarmup(user:string,couple:string,ids:string[],pending:Map<string,Place>,reader:AbortSignal) {
        const stop = new AbortController()
        const signal = AbortSignal.any([stop.signal,lifetime.signal])
        const versions = new Map(ids.map(id=>[id,pending.get(id)!.version]))
        const collect = async () => {
            const results:Result[] = []
            const feed = placeFeed('visited',user,couple,[],signal,ids)
            for await (const batch of locations.track(feed,signal,versions)) results.push(batch)
            return results
        }
        const job:Warmup = {versions,stop,reader,results:collect().catch(()=>[unavailable()]).finally(()=>{
            if (warmup === job) warmup = undefined
        })}
        warmup = job
        retain(job,reader)
        return job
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
        if (active.aborted) return
        const take = kind === 'visited' && !change ? takeVisits : undefined
        if (kind === 'visited') takeVisits = undefined
        const seed = take ? await take(userId,coupleId).catch(()=>null) : null
        if (active.aborted) return
        let shared = kind === 'visited' ? warmup : undefined
        if (shared) retain(shared,active)
        let priority = seed?.priority ?? []
        let warm = !!seed
        let first = true
        const knownIds = [...new Set([...(shared?.versions.keys() ?? []), ...known.keys()])]
            .filter(id=>!delta || delta.ids.includes(id)).slice(0,500)
        const source = seed ? [{...seed.snapshot,items:seed.snapshot.items?.map(p=>({...p}))}]
            : locations.track(placeFeed(kind,userId,coupleId,knownIds,active,undefined,delta?.ids),active)
        for await (const result of source) {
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
            if (shared) for (const p of result.items ?? []) {
                if (shared.versions.has(p.id) && !p.live) p.live = 'loading'
            }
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
            if (shared) {
                const {versions,results} = shared
                shared = undefined
                const matched = new Set<string>()
                for (const batch of await results) {
                    if (active.aborted) return
                    if (!batch.ok) { yield batch; return }
                    const items = batch.items?.filter(p=>versions.has(p.id) && versions.get(p.id)===p.version &&
                        pending.get(p.id)?.version===p.version)
                    if (items?.length) {
                        for (const item of items) matched.add(item.id)
                        yield reconcile({ok:true,items},known)
                    }
                }
                // A record may change or disappear during lookup. End only
                // its old loading state, without caching a version mismatch.
                const missing:Place[] = []
                for (const [id,version] of versions) {
                    const current = pending.get(id)
                    if (current?.version === version) {
                        if (!matched.has(id)) missing.push({...current,live:'missing'})
                        pending.delete(id)
                    } else if (current) priority.push(id)
                }
                if (missing.length && !active.aborted) yield {ok:true,items:missing}
                continue
            }
            const ids = await demand.next(kind,new Set(pending.keys()),active,priority)
            priority = []
            if (!ids.length || active.aborted) return
            const cache = current()
            const resolved = ids.filter(id=>cache.has(id)).map(id=>({...pending.get(id)!,live:undefined}))
            if (resolved.length) yield reconcile({ok:true,items:resolved},cache)
            const needed = ids.filter(id=>!cache.has(id))
            if (active.aborted) return
            // Missing records are not resubmitted, even after a partial batch.
            for (const id of ids) if (cache.has(id)) pending.delete(id)
            if (warm && needed.length) {
                warm = false
                shared = startWarmup(userId,coupleId,needed,pending,active)
                continue
            }
            if (needed.length) {
                const feed = placeFeed(kind,userId,coupleId,[],active,needed)
                const versions = new Map(needed.map(id=>[id,pending.get(id)!.version]))
                for await (const batch of locations.track(feed,active,versions)) {
                    if (active.aborted) return
                    if (!batch.ok) { yield batch; return }
                    yield reconcile(batch,cache)
                }
            }
            for (const id of needed) pending.delete(id)
        }
    }
    async function run(action:Action, input?:Input) {
        if (action === 'state') {
            const read = ++stateRead
            const state = await request(action, input)
            if (read !== stateRead || state.error === 'unavailable') return state
            const next = state.ok && state.status === 'active'
                ? {coupleId:state.coupleId,userId:state.self?.id} : undefined
            if (!next || scope?.coupleId !== next.coupleId || scope?.userId !== next.userId) reset()
            if (!next || read !== 1) takeVisits = undefined
            scope = next
            return state
        }
        if (action !== 'list' && action !== 'detail') return request(action, input)
        const start = generation
        const known = current()
        if (action === 'detail' && typeof input?.id === 'string' && !known.has(input.id)) {
            const flight = locations.get(input.id)
            if (flight) {
                // Keep the fresh detail RPC for permissions, reviews and photos.
                // Only suppress its provider call for the exact pending row.
                const detail = await request(action,input,[input.id])
                if (!detail.ok || !detail.place || detail.place.live) return detail
                if (start !== generation) return unavailable()
                const patch = await matchingLocation(flight,detail.place)
                if (start !== generation) return unavailable()
                if (patch) {
                    const merged = mergeLocations({ok:true,items:[{...detail.place,live:'loading'}]},[patch])
                    return {...detail,place:merged.items?.[0]}
                }
            }
        }
        const result = await request(action, input, [...known.keys()])
        return start !== generation || !result.ok ? result : reconcile(result,known)
    }
    return { run, list, demand, clear }
}
