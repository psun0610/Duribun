import type { Action, Input, Result } from '../../types'

type Request = (action:Action, input?:Input, known?:string[]) => Promise<Result>
// A restored page, later state checks and all writes use the normal live API.
const consumed = new WeakSet<Promise<Result | null>>()

export function firstState(request:Request, first?:Promise<Result | null>) {
    const discard = () => { if (first) consumed.add(first) }
    async function run(action:Action, input?:Input, known?:string[]) {
        if (action === 'state' && first && !consumed.has(first)) {
            discard()
            const snapshot = await first.catch(() => null)
            if (snapshot) return snapshot
        }
        return request(action, input, known)
    }
    return {run, discard}
}
