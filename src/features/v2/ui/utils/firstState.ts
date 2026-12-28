import type { Action, Input, Result } from '../../types'
import { documentExit } from './documentExit'

type Request = (action:Action, input?:Input, known?:string[]) => Promise<Result>
export type FirstVisits = {userId:string; coupleId:string; snapshot:Result; priority:string[]}
// A restored page, later state checks and all writes use the normal live API.
const consumed = new WeakSet<Promise<Result | null>>()

// React Flight implements a thenable. Its .then() need not return a chained
// promise, so calling the inherited .catch() can discard even a valid value.
async function readDocument<T>(part:Promise<T>) {
    try { return await part } catch { return null }
}

export function firstState(request:Request, first?:Promise<Result | null>, visits?:Promise<FirstVisits | null>) {
    let epoch = 0
    let eligible = false
    const discard = () => {
        epoch++
        eligible = false
        if (first) consumed.add(first)
    }
    async function run(action:Action, input?:Input, known?:string[]) {
        if (action === 'state') {
            const fresh = first && !consumed.has(first)
            discard()
            if (fresh) {
                const read = epoch
                const snapshot = await readDocument(first)
                if (snapshot && read===epoch) {
                    eligible = snapshot.ok && snapshot.status==='active'
                    return snapshot
                }
            }
        }
        const exit = documentExit()
        if (exit && (action==='state' || action==='list' || action==='detail')) {
            const read = epoch
            if (!await exit || read!==epoch) return {ok:false,error:'unavailable'} as const
        }
        return request(action, input, known)
    }
    async function takeVisits(userId:string,coupleId:string) {
        if (!eligible || !visits) return null
        eligible = false
        const read = epoch
        const result = await readDocument(visits)
        if (read!==epoch || result?.userId!==userId || result.coupleId!==coupleId) return null
        return {snapshot:result.snapshot,priority:result.priority}
    }
    return {run, discard, takeVisits}
}
