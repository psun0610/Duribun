import type { Place, Result } from '../../types'

type Batch = {version:number; result:Promise<Result | undefined>}

// Owned by one visible journal. A feed provides one authorized location patch
// after its optional snapshot. No result remains in this map once it arrives.
export const pendingLocations = () => {
    const flights = new Map<string,Batch>()
    async function* track(source:AsyncGenerator<Result>, signal:AbortSignal, targets?:Map<string,number>) {
        let finish:((batch?:Result)=>void) | undefined
        const stop = () => finish?.()
        const begin = (versions:Map<string,number>) => {
            if (signal.aborted || !versions.size) return
            const result = new Promise<Result | undefined>(resolve => {
                finish = batch => {
                    signal.removeEventListener('abort',stop)
                    for (const id of versions.keys()) if (flights.get(id)?.result === result) flights.delete(id)
                    finish = undefined
                    resolve(batch)
                }
            })
            for (const [id,version] of versions) flights.set(id,{version,result})
            signal.addEventListener('abort',stop,{once:true})
        }
        if (targets) begin(targets)
        try {
            for await (const batch of source) {
                finish?.(batch)
                if (!targets && batch.lookupIds?.length) {
                    const ids = new Set(batch.lookupIds)
                    begin(new Map(batch.items?.filter(p=>ids.has(p.id) && p.live==='loading').map(p=>[p.id,p.version])))
                }
                yield batch
            }
        } finally {
            stop()
        }
    }
    return {track, get:(id:string)=>flights.get(id)}
}

// A slow or interrupted list must not hold a detail behind an entire batch.
export const matchingLocation = async (flight:Batch, place:Place) => {
    if (flight.version !== place.version) return
    let timer:ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<undefined>(resolve => { timer=setTimeout(()=>resolve(undefined),250) })
    const batch = await Promise.race([flight.result,timeout])
    clearTimeout(timer)
    return batch?.ok ? batch.items?.find(p=>p.id===place.id && p.version===place.version && p.live==='found') : undefined
}
