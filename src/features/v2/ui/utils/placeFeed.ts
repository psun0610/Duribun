import type { Kind, Place, Result } from '../../types'
import { unavailable } from './journal.utils'
import { documentExit } from './documentExit'

// Network frames can split both NDJSON lines and multibyte Korean characters.
// A clean EOF without the final acknowledgement is still an interrupted read.
export async function* placeFeed(kind:Kind, userId:string, coupleId:string, known:string[], signal:AbortSignal,
    ids?:string[], changedIds?:string[], home=false) {
    const exit = documentExit()
    if (exit && (!await exit || signal.aborted)) return
    const response = await fetch('/api/journal/places', {
        method:'POST', headers:{'Content-Type':'application/json',...(home?{'X-Duribun-Map':'home'}:{})}, cache:'no-store', signal,
        body:JSON.stringify({kind,userId,coupleId,known,ids,changedIds}),
    })
    if (!response.body || !response.headers.get('content-type')?.includes('application/x-ndjson')) {
        yield unavailable()
        return
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let pending = ''
    let first = true
    try {
        while (!signal.aborted) {
            const {done,value} = await reader.read()
            if (done) throw Error('Interrupted place stream')
            pending += decoder.decode(value,{stream:true})
            let end = pending.indexOf('\n')
            while (end !== -1) {
                const result:Result = JSON.parse(pending.slice(0,end))
                pending = pending.slice(end+1)
                if (!result.ok) { yield result; return }
                if (!Array.isArray(result.items)) {
                    if (first) throw Error('Missing snapshot')
                    return
                }
                first = false
                yield result
                end = pending.indexOf('\n')
            }
        }
    } finally {
        await reader.cancel().catch(() => undefined)
    }
}

// A location response may never overwrite a review, a photo or an updated record.
export const mergeLocations = (snapshot:Result, patches:Place[], detail=false) => {
    const updates = new Map(patches.map(p=>[p.id,p]))
    const items = snapshot.items?.map(place=>{
        const patch = updates.get(place.id)
        if (!patch || place.live !== 'loading' || place.version !== patch.version) return place
        const {live,liveName,address,latitude,longitude} = patch
        // Provider metadata belongs to the open detail. Keep the original
        // list, filters, and region counts independent of map navigation.
        if (!detail) return {...place,live,latitude,longitude}
        return {...place,live,liveName,address,latitude,longitude,
            name:place.userPlaceName || place.name,region:place.userRegionCode || place.region,
            category:place.autoCategory && !place.categoryDeferred ? patch.category : place.category}
    })
    return {...snapshot,items}
}
