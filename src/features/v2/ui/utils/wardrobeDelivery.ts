type Signal = (kind:'retry'|'ack',revision:number)=>Promise<void>
type Options = {send:Signal; load:(revision:number)=>Promise<void>}

// One delivery per couple. The newest committed revision supersedes previous ones.
// Retransmit only the invalidation, never the original write.
export function wardrobeDelivery({send,load}:Options) {
    let stopped=false
    let displayed=-1
    let confirmed=-1
    let sending=-1
    let own=-1
    let wanted=-1
    let loading=-1
    let retry:ReturnType<typeof setTimeout>|undefined
    let recover:ReturnType<typeof setTimeout>|undefined
    const notify=(kind:'retry'|'ack',revision:number)=>{
        if (!stopped) void send(kind,revision).catch(()=>{/* next bounded attempt or reconnect */})
    }
    function schedule(revision:number,attempt=0) {
        const delay=[3000,5000,9000][attempt]
        if (stopped || !delay || revision<=confirmed || revision!==own) return
        retry=setTimeout(()=>{
            if (stopped || revision<=confirmed || revision!==own) return
            notify('retry',revision)
            schedule(revision,attempt+1)
        },delay)
    }
    function acknowledge() {
        if (wanted<0 || wanted===sending || displayed<wanted) return
        clearTimeout(recover)
        if (wanted!==own) notify('ack',wanted)
        wanted=-1
    }
    async function receive(revision:number,attempt=0) {
        if (stopped || wanted!==revision || revision===sending || loading===revision) return
        if (displayed>=revision) return acknowledge()
        clearTimeout(recover)
        loading=revision
        try { await load(revision) } catch { /* retry a transient failure below */ }
        if (loading!==revision) return
        loading=-1
        if (stopped || wanted!==revision) return
        // Give React a chance to commit the snapshot before checking again.
        const delay=[600,1800][attempt]
        if (delay) recover=setTimeout(()=>void receive(revision,attempt+1),delay)
    }
    return {
        begin(revision:number) { sending=revision },
        finish(revision:number,ok:boolean,committed=revision) {
            if (stopped || sending!==revision) return
            sending=-1
            if (ok) {
                own=committed
                clearTimeout(retry)
                schedule(committed)
                if (wanted>=0 && wanted<=committed) wanted=-1
            } else if (wanted===revision) void receive(revision)
        },
        signal(kind:'state'|'applied',revision:number) {
            if (stopped) return
            if (kind==='applied') {
                confirmed=Math.max(confirmed,revision)
                if (own<=confirmed) clearTimeout(retry)
                return
            }
            if (revision===own || revision<wanted) return
            wanted=revision
            if (displayed>=revision) acknowledge()
            else void receive(revision)
        },
        // Called by a React effect after rendering, not when the HTTP request resolves.
        rendered(revision:number) {
            displayed=revision
            acknowledge()
        },
        stop() {
            stopped=true
            clearTimeout(retry)
            clearTimeout(recover)
        },
    }
}
