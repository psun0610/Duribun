import type { Result } from '../../types'
import { unavailable } from './journal.utils'

// Only repeat reads. A newer snapshot or page teardown invalidates the entire attempt.
export async function readSnapshot(read:()=>Promise<Result>, current:()=>boolean) {
    for (const delay of [0,500,1500,4000]) {
        if (delay) await new Promise(resolve=>setTimeout(resolve,delay))
        if (!current()) return
        const result=await read().catch(unavailable)
        if (!current()) return
        if (result.error!=='unavailable' || delay===4000) return result
    }
}
