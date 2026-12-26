import type { Change } from './journalDelivery'

// A read that started before the notification cannot acknowledge it. A later
// successful render may cover several notifications for the same view.
export function journalCommit() {
    let epoch=0
    const views=new Set<string>()
    const pending=new Map<()=>void,{epoch:number;waiting:Set<string>;time:number}>()
    function rendered(view:string,version:number) {
        for (const [done,batch] of pending) {
            if (version<batch.epoch || !batch.waiting.delete(view) || batch.waiting.size) continue
            pending.delete(done)
            done()
        }
    }
    return {
        version:()=>epoch,
        mount(view:string) {
            views.add(view)
            return ()=>{
                views.delete(view)
                rendered(view,epoch)
            }
        },
        expect({kind,id}:Change,done:()=>void) {
            const time=Date.now()
            for (const [fn,batch] of pending) if (time-batch.time>120000) pending.delete(fn)
            const waiting=new Set(['state'])
            for (const view of views) {
                if (kind==='places' || (kind==='reviews' && view==='visited') ||
                    (kind==='picks' && view==='candidate') ||
                    (kind!=='state' && view.startsWith('detail:') && (!id || view==='detail:'+id))) waiting.add(view)
            }
            pending.set(done,{epoch:++epoch,waiting,time})
        },
        rendered,
        clear:()=>pending.clear(),
    }
}
