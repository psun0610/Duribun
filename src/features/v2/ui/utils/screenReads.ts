import type { PushItem } from '../../pushClient'

export type ReadScreen='wish'|'bell'|'ranking'|'detail'
type Visit={entry?:PushItem[]; seen:Set<string>}

// A committed navigation ends a visit. Component cleanup also runs during
// reloads, strict effects and lazy loading, so it must never acknowledge data.
export function createScreenReads() {
    const open=new Map<ReadScreen,Visit>()
    return {
        sync(active:ReadScreen[],unread?:PushItem[]) {
            const leaving=new Set<string>()
            for(const [key,visit] of open) {
                if(active.includes(key)) continue
                for(const id of visit.seen) leaving.add(id)
                open.delete(key)
            }
            for(const key of active) {
                const visit=open.get(key) ?? {seen:new Set<string>(),entry:undefined}
                if(!visit.entry && unread) visit.entry=unread
                open.set(key,visit)
            }
            return (unread??[]).filter(event=>leaving.has(event.id)).map(event=>event.id)
        },
        exposeNotifications(ids:string[]) {
            const visit=open.get('bell')
            if(!visit?.entry)return
            const shown=new Set(ids)
            for(const item of visit.entry)if(shown.has(item.id))visit.seen.add(item.id)
        },
        expose(key:ReadScreen,targets:Iterable<string>,kind:'pick'|2|3) {
            const visit=open.get(key)
            if(!visit?.entry)return
            const ids=new Set(targets)
            for(const item of visit.entry) {
                if(item.target && ids.has(item.target) &&
                    (kind==='pick' ? item.kind===1 || item.kind===5 : item.kind===kind))visit.seen.add(item.id)
            }
        },
    }
}

export function extraAddress(address:string,region:string,summary:string) {
    const compact=(text:string)=>text.trim().replace(/\s+/g,' ')
    const value=compact(address)
    return value===compact(region) || value===compact(summary) ? '' : address
}
