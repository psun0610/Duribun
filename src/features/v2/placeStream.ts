import { failure, isId, type gateway } from './gateway'
import { prepareLookups, resolveLookups } from './live'
import type { Kind, Place, Result } from './types'
import { podium } from './ui/utils/podium.utils'

type Session = Pick<NonNullable<Awaited<ReturnType<typeof gateway>>>, 'uid' | 'call'>
export type PlaceRequest = {
    userId: string; coupleId: string; kind: Kind; known: string[]; ids?: string[]; changedIds?: string[]
}
export type PlaceLine = Result | {ok:true; items:ReturnType<typeof display>[]}

// Never replay review, photo or ownership data from an earlier DB snapshot.
function display({id, version, live, liveName, name, address, latitude, longitude, region, category, autoCategory}: Place) {
    return {id, version, live, liveName, name, address, latitude, longitude, region, category, autoCategory}
}

function priority(items: Place[]) {
    if (!items.length || items[0].kind === 'legacy') return new Set<string>()
    // The DB already sorts dated visits newest first, including a stable tie-break.
    const recent = items[0].date ? items[0] : items.reduce((best,p) =>
        (p.recordedAt ?? '') > (best.recordedAt ?? '') ? p : best)
    const leaders = recent.kind === 'visited' ? podium(items, 'restaurant').slice(0,3).map(row => row.place) : []
    // Authored cards can render from the journal. Only an explicit IDs request
    // can resolve them, even when they are the latest visit or on the podium.
    return new Set([recent, ...leaders].filter(p => !p.userPlaceName).map(p => p.id))
}

// Older duribun.browse ignores snapshot and returns pages of 20. Use the
// actual first page size for both versions and preserve the server's order.
const parallel = 3

function validChanges(data: Result, kind: Kind, requested: string[]) {
    const {order,versions,items,total,hasMore} = data
    if (!data.ok || !Array.isArray(order) || !Array.isArray(items) || hasMore !== false ||
        !Array.isArray(versions) || versions.length !== total ||
        !versions.every(v => Number.isSafeInteger(v) && v >= 1) ||
        order.length !== total || !order.every(isId) || new Set(order).size !== total) return false
    const ids = new Set(requested)
    let index = 0
    for (const [i,id] of order.entries()) {
        if (!ids.has(id)) continue
        const p = items[index++]
        if (p?.id !== id || p.version !== versions[i] || p.kind !== kind ||
            (kind === 'candidate' && !p.mine && !p.partner)) return false
    }
    return index === items.length
}

async function snapshot(db: Session, scope: PlaceRequest, signal: AbortSignal, singlePage = false): Promise<Result> {
    const {kind} = scope
    const changed = scope.changedIds ?? scope.ids
    const read = (offset: number, changedIds?: string[]) => db.call('list', {
        kind, filter:'all', offset, snapshot:true, ...(changedIds?.length ? {changedIds} : {}),
    })
    let first = await read(0, changed)
    if (singlePage && first.hasMore) return failure()
    if (changed?.length) {
        if (validChanges(first, kind, changed)) {
            const {order,versions,items,total,counts,regions} = first
            return {ok:true, order, versions, items, total, counts, regions, hasMore:false}
        }
        // A pre-migration DB ignores changedIds and already returned page 1.
        // Never patch from a partial or inconsistent order, or retry a denial.
        if (first.error === 'invalid' || (first.ok && (first.order !== undefined || first.versions !== undefined))) {
            signal.throwIfAborted()
            first = await read(0)
        }
    }
    if (!first.ok) return failure(first.error)
    if (first.order !== undefined || first.versions !== undefined) return failure('conflict')
    const {total, counts, regions} = first
    if (total == null || !Number.isSafeInteger(total) || total < 0) return failure()
    const rows = first.items?.length ?? 0
    if (rows > 250 || (!rows && total)) return failure('conflict')
    const ids = new Set<string>()
    const items: Place[] = []
    let pages = [first]
    for (;;) {
        for (const page of pages) {
            if (!page.ok) return failure(page.error)
            const end = Math.min(total, items.length + rows)
            if (page.total !== total || page.hasMore !== (end < total) ||
                !Array.isArray(page.items) || page.items.length !== end - items.length) {
                return failure('conflict')
            }
            for (const place of page.items) {
                if (!isId(place.id) || ids.has(place.id) || place.kind !== kind) return failure('conflict')
                ids.add(place.id)
                items.push(place)
            }
        }
        signal.throwIfAborted()
        if (items.length === total) break
        const length = Math.min(parallel, Math.ceil((total - items.length) / rows))
        pages = await Promise.all(Array.from({length}, (_, i) => read(items.length + rows * i)))
    }
    if (total > rows) {
        const changed = await checkScope(db, scope)
        if (changed) return changed
    }
    const visible = kind === 'candidate' ? items.filter(p => p.mine || p.partner) : items
    return {ok:true, items:visible, total, counts, regions, hasMore:false}
}

// The client supplies expected identities only. The active membership and
// every page (including private photo/review visibility) come from public.v2.
async function checkScope(db: Session, scope: PlaceRequest) {
    if (db.uid !== scope.userId) return failure('unauthorized')
    const state = await db.call('state')
    if (!state.ok) return failure(state.error)
    if (state.status === 'locked' || state.status === 'deleting') return failure('locked')
    if (state.status !== 'active' || state.self?.id !== db.uid || state.coupleId !== scope.coupleId) {
        return failure('forbidden')
    }
}

// The server document may carry one complete DB page. Resolve external
// locations only when the visible journal actually consumes the page.
export async function initialVisits(db: Session, coupleId:string) {
    const scope:PlaceRequest = {kind:'visited', userId:db.uid, coupleId, known:[]}
    const started = Date.now()
    const result = await snapshot(db,scope,new AbortController().signal,true)
    if (!result.ok || !result.items || result.counts?.visited !== result.items.length) return null
    if (await checkScope(db,scope)) return null
    const leaders = priority(result.items)
    prepareLookups(result.items,new Set(),new Set())
    const ids = result.items.filter(p=>p.live==='loading' && leaders.has(p.id)).map(p=>p.id)
    // Duration only. The invocation timestamp links this to the document request.
    if (process.env.NODE_ENV==='production') console.info('journal-home-v1 readyMs='+ (Date.now()-started))
    return {userId:db.uid,coupleId,snapshot:result,priority:ids}
}

export async function* placeStream(db: Session, scope: PlaceRequest, signal: AbortSignal): AsyncGenerator<PlaceLine> {
    signal.throwIfAborted()
    const denied = await checkScope(db, scope)
    if (denied) { yield denied; return }
    signal.throwIfAborted()
    const result = await snapshot(db, scope, signal)
    if (!result.ok || !result.items) { yield result; return }

    // A targeted request can only narrow the freshly authorized set, never
    // supply a query or expand the visible records to another kind or couple.
    const requested = scope.ids ? new Set(scope.ids) : priority(result.items)
    const groups = prepareLookups(result.items, new Set(scope.known), requested)
    // Mark only the lookups that will actually follow this snapshot. Other
    // loading rows may never enter the viewport and must not block a detail.
    if (!scope.ids) {
        const lookupIds = groups.flatMap(group => group.records.map(place => place.id))
        yield lookupIds.length ? {...result,lookupIds} : result
    }
    if (groups.length) {
        signal.throwIfAborted()
        const limited = await resolveLookups(groups, signal)
        signal.throwIfAborted()
        // A disconnect during a slow provider request must stop further delivery.
        const changed = await checkScope(db, scope)
        if (changed) { yield changed; return }
        const items = groups.flatMap(group => group.records.map(display))
        if (limited) {
            const resolved = items.filter(item => item.live === 'found')
            if (resolved.length) yield {ok:true, items:resolved}
            yield failure('rate_limit')
            return
        }
        yield {ok:true, items}
    } else if (scope.ids) yield {ok:true, items:[]}
    yield {ok:true}
}
