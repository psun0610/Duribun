import type { Command, Options, Params, Post, Reply, Relation } from '../../social/model'
import type { Api } from '../types/ui.types'

// Imported only from the development QA route, scoped to one synthetic API.
function create() {
    const options:Options={scope:0,fields:31,partner:1,partnerFields:31,excluded:false,title:'두리 커플',intro:''}
    const people:Relation[]=[{handle:'blue',kind:'friend',title:'모모네',intro:'가까운 곳부터 여행해요.'}]
    const cards:Post[]=['밤비와 토리','모모네'].map((title,i)=>({
        title,handle:i?'blue':'orange',id:'post'+i,name:i?'오후의 정원':'소담식당',scope:i?1:2,
        intro:'가까운 곳부터 여행해요.',address:i?'부산 수영구':'서울 마포구 합정동',category:i?'cafe':'restaurant',
        friend:!!i,following:false,followers:0,follows:0,count:1,saved:false,average:4.8,
        reviews:[{vote:'yes',comment:'창가 자리에 앉아 천천히 쉬기 좋은 곳.'},{vote:'yes'}],tags:['조용한 식사','기념일'],
        photos:['/start/'+(i?'cake':'sodam')+'.webp'],mine:false,
    }))
    if (new URLSearchParams(location.search).has('socialPages')) {
        for(let i=2;i<9;i++) cards.push({...cards[0],id:'post'+i,name:'소담 '+i+'호점',count:8})
        cards[0].count=8
    }
    let code:string|undefined
    return (action:Command,input:Params):Reply=>{
        const ok={ok:true}
        if (action==='feed') {
            const offset=input.offset||0
            const matches=input.mine?[]:cards.filter(c=>!input.handle||input.handle===c.handle)
            return {...ok,more:matches.length>offset+6,cards:matches.slice(offset,offset+6).map(c=>({...c,
            following:people.some(p=>p.handle===c.handle && p.kind==='follow'),
            friend:people.some(p=>p.handle===c.handle && p.kind==='friend'),
            }))}
        }
        if (action==='configure'||action==='exclude'||action==='profile') Object.assign(options,input)
        if (action==='settings'||action==='configure'||action==='exclude') return {...ok,...options}
        if (action==='friends') return {...ok,people:[...people],code}
        if (action==='invite') {code='H'+Math.random().toString(16).slice(2,7).toUpperCase();return {...ok,code}}
        if (action==='cancel') code=undefined
        const other={handle:'spring',title:'해솔과 우주',intro:'주말마다 새로운 동네를 걸어요.'}
        if (action==='preview'||action==='accept') {
            if (input.code===code) return {ok:false,error:'own'}
            if (input.code!=='H7Q2M9'||people.some(p=>p.handle==='spring')) return {ok:false,error:'code'}
            if (action==='preview') return {...ok,...other}
            people.push({...other,kind:'friend'})
        }
        const index=cards.findIndex(c=>c.id===input.post)
        if (index>=0 && action==='pick') cards[index].saved=true
        if (index>=0 && ['hide','report'].includes(action)) cards.splice(index,1)
        if (['block','follow','unfollow','unfriend','unblock'].includes(action)) {
            for(let i=people.length-1;i>=0;i--) if(people[i].handle===input.handle &&
                (action==='block'||'un'+people[i].kind===action)) people.splice(i,1)
            const i=cards.findIndex(c=>c.handle===input.handle)
            if(i>=0 && (action==='block'||action==='follow')){
                people.push({...cards[i],kind:action})
                if(action==='block') cards.splice(i,1)
            }
        }
        return ok
    }
}
const sessions = new WeakMap<object,ReturnType<typeof create>>()
export async function preview(owner:Api,command:Command,params:Params):Promise<Reply> {
    if (!sessions.has(owner)) sessions.set(owner,create())
    const r=sessions.get(owner)!(command,params)
    if (command!=='settings' || !params.entry) return r
    const {place}=await owner.run('detail',{id:params.entry})
    if (!place) return {...r,manual:true}
    const complete=place.myRated&&place.partnerRated
    const manual=!!place.userPlaceName&&!place.providerId
    const publicExample=new URLSearchParams(location.search).has('socialPreview')
    const scope=complete&&publicExample&&!manual&&!r.excluded?1:0
    const info={...r,complete,manual,placeTitle:place.name,publishedScope:scope,publishedFields:scope?31:0}
    if (!scope || !params.inspect) return info
    return {...info,projection:{
        id:place.id,title:r.title!,intro:'',handle:'ours',mine:true,photos:(place.photos||[])
            .filter(f=>f.shareIncluded===true && owner.photo).map(f=>owner.photo!(f.path)),
        name:place.name,address:place.address,friend:false,following:false,followers:0,follows:0,count:1,
        saved:false,scope,average:place.average??undefined,tags:place.commonTags||[],
        reviews:[place.myReview,place.partnerReview].map(review=>({
            vote:review?.recommendation??undefined,reason:review?.recommendation?review.reason??undefined:undefined,
            scores:review?.metrics.map(m=>({label:m.label,value:m.score})),
        })),
    }}
}
