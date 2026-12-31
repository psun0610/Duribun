import type { Action, Input, Kind, Place, Result } from '../../types'
import type { Change } from './journalDelivery'
import type { ChangeSet, PlaceDelta } from '../types/ui.types'

type Baseline = { version?: number; revision: number; result: Result; interrupted?: boolean }

// The sender suppresses its own broadcast. Use the receipt's place id or the
// original target for updates, never a photo id or a guessed registration id.
export function localChange(action: Action | 'upload', result: Result, input: Input): (Change & {id:string}) | undefined {
    if (!result.ok) return
    const id = action === 'register' ? result.id : input.id
    if (typeof id !== 'string' || !id || (result.id && result.id !== id)) return
    switch (action) {
    case 'review': case 'deleteReview': return {kind:'reviews',id}
    case 'interest': return {kind:'picks',id}
    case 'register': return {kind:(result.kind ?? input.kind) === 'candidate' ? 'picks' : 'places',id}
    case 'visit': case 'undo': case 'deleteVisit': case 'updatePlace':
    case 'upload': case 'deletePhoto': case 'setCover': case 'orderPhotos': return {kind:'places',id}
    }
}

// Only the immediate successor of an applied list can reuse its rows. A missed
// render, a reconnect or a newer delivery awaiting its batch needs a full read.
export function nextDelta(previous: Baseline | undefined, patch: ChangeSet | undefined,
    revision: number, epoch: number): PlaceDelta | undefined {
    if (!previous?.result.ok || previous.interrupted || !patch || previous.version !== patch.from ||
        previous.revision !== revision || patch.epoch !== epoch) return
    return {base: previous.result, ids: patch.ids}
}

// The server owns sorting, membership and all fields on changed rows. Never
// spread previous review or photo fields into a newly restricted record.
export function mergeDelta(kind: Kind, {base, ids}: PlaceDelta, response: Result): Result | undefined {
    const {items, order, versions, total, counts, regions} = response
    if (!base.ok || !base.items || !response.ok || !Array.isArray(order) || !Array.isArray(items) ||
        !Array.isArray(versions) || versions.length !== order.length ||
        order.length !== total || counts?.[kind] !== total || !Array.isArray(regions) ||
        response.hasMore !== false || new Set(order).size !== total) return
    const changed = new Set(ids)
    const rows = new Map<string,Place>()
    for (const row of base.items) {
        if (row.kind !== kind) return
        if (!changed.has(row.id)) rows.set(row.id,row)
    }
    for (const row of items) {
        if (!changed.delete(row.id) || row.kind !== kind) return
        rows.set(row.id,row)
    }
    if (rows.size !== total) return
    const sorted: Place[] = []
    // A lost change for a different place can leave revoked fields in a reused
    // row. Check every position before exposing any part of this snapshot.
    for (const [index,id] of order.entries()) {
        const row = rows.get(id)
        if (!row || !Number.isSafeInteger(versions[index]) || versions[index] < 1 || row.version !== versions[index] ||
            (kind === 'candidate' && !row.mine && !row.partner)) return
        sorted.push(row)
    }
    return {ok:true, items:sorted, total, counts, regions, hasMore:false}
}
