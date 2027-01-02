type Read=(id?:string,saved?:boolean)=>Promise<string[]|null>
type State={ids?:ReadonlySet<string>;busy?:string;failed?:string}
const sessions=new WeakMap<object,Map<string,ReturnType<typeof createStore>>>()

export function bookmarkStore(owner:object,user:string,space:string,request:Read){
    let cache=sessions.get(owner)
    if(!cache)sessions.set(owner,cache=new Map())
    const key=user+':'+space
    let store=cache.get(key)
    if(!store){
        store=createStore(request)
        cache.set(key,store)
    }
    return store
}

function createStore(request:Read){
    const listeners=new Set<()=>void>()
    let state:State={}
    let updated=0
    function publish(next:State){
        state=next
        listeners.forEach(notify=>notify())
    }
    async function run(id?:string,venue?:string){
        if(state.busy)return
        const previous=state.ids
        const save=venue ? !previous?.has(venue) : undefined
        let ids=previous
        if(venue){
            const next=new Set(previous)
            if(save)next.add(venue)
            else next.delete(venue)
            ids=next
        }
        publish({busy:venue||'read',ids})
        const result=await request(id,save).catch(()=>null)
        if(result){
            updated=Date.now()
            publish({ids:new Set(result)})
        }else{
            publish({failed:venue||'read',ids:previous})
        }
    }
    return {
        get:()=>state,
        subscribe(notify:()=>void){
            listeners.add(notify)
            return ()=>{listeners.delete(notify)}
        },
        load(){
            if(!state.ids || Date.now()-updated>=300_000)void run()
        },
        toggle(id:string,venue:string){
            if(!state.ids)void run()
            else void run(id,venue)
        }
    }
}
