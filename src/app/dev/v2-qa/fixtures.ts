import sodam from './sodam.webp'
import bakery from './bakery.webp'
import cake from './cake.webp'
import type { PushState } from '@/features/v2/pushClient'
import type { Api } from '@/features/v2/ui/types/ui.types'
import type { Growth, Hit, Input, PairState, PetSpecies, Place, Result, Review } from '@/features/v2/types'
import { REVIEW_RATING_OPTIONS, REVIEW_TAG_OPTIONS } from '@/features/review/const/reviewSubmission.const'
import { dayInKorea } from '@/features/v2/ui/utils/journal.utils'
import { sessionLookup } from '@/features/v2/ui/utils/sessionLookup'

const names = ['소담','연남 책방','노을 정원','동백 식당','산책로','고요 베이커리','온기','오후의 숲','작은 미술관']
const searchHit: Hit = {
    providerId:'101',providerUrl:'', token:'qa',
    name:'골목 식당', address:'대구 중구 동성로2가 11',roadAddress:'대구 중구 동성로 12',
    category:'restaurant', categoryHint:'음식점',
    latitude:35.8681, longitude:128.5955,
}
const freeSearchHits = new Map<string,Hit>(['경기 힙포','광명 힙포','힙포'].map((query,index)=>[query,{
    ...searchHit,providerId:String(880+index),name:['힙포 본점','힙포 광명점','힙포 역앞점'][index],
    address:'경기 광명시 일직동 '+(10+index),roadAddress:'경기 광명시 일직로 '+(10+index),
    latitude:37.42+index*.001,longitude:126.89,
}]))
const building = {
    source:'address', category:null,
    latitude:35.1533, longitude:129.1186,
} as const
const tags = ['조용해요','커피 맛집','뷰 좋아요','대화하기 좋아요'].map((label,id) => ({label,id:String(id)}))
const review = (rating:number, comment:string):Review => ({
    rating, comment, tagIds:['0'], edited:false,legacy:false,incomplete:false,metrics:['커피맛','디저트','분위기','좌석편의','만족도'].map(label=>({label,score:rating})),
})
const visiblePlace = (place:Place):Place => {
    const shared = place.kind==='candidate' || (place.myRated && place.partnerRated)
    const photos = place.photos?.filter(photo=>photo.mine || shared) ?? []
    const cover=photos.find(photo=>photo.path===place.thumbnail) ?? photos.at(-1)
    return {...place,photos,thumbnail:cover?.path ?? null}
}

const careAction = (growth:Growth, input:Input, roundId?:string):Growth | undefined => {
    const {care,revision} = growth
    const {kind,item} = input
    if (!care || care.date!==input.date || typeof kind!=='string') return
    const next = {...growth, revision:revision+1}
    if (kind==='gift') {
        if (item!=='pudding' && item!=='crown' || growth.gifts?.includes(item)) return
        return {...next, gifts:[...growth.gifts ?? [],item]}
    }
    const {day,actor} = care
    const events = [...day.events,{actor,kind}]
    next.care = {...care,day:{...day,events}}
    if (kind==='cookie' || kind==='milk') {
        if (kind!==care.kind) return
        if (kind==='cookie') {
            next.care.day.cookie = actor
            next.xp += .5
        } else {
            next.care.day.milk = true
            next.milkDays = (growth.milkDays ?? 0)+1
        }
        next.care.kind = null
        next.snack = false
        next.asleep = false
    } else if (kind==='sleep' || kind==='wake' || kind==='play') {
        next.asleep = kind==='sleep'
    } else if (kind==='catch') {
        if (!roundId || roundId!==input.roundId || input.combo!==10 || day.events.some(event=>event.kind==='catch')) return
        next.xp += .5
    } else if (kind!=='pet') return
    return next
}
const sample = (i:number, screen:string):Place => {
    const candidate = i >= 24
    const myRated = !candidate && (i ? i % 2 === 0 : ['compare','waiting','home'].includes(screen))
    const partnerRated = !candidate && (i ? i % 4 < 2 : ['compare','write','home','photo'].includes(screen))
    const shared = i === 0 && myRated && partnerRated
    const photos = []
    if (shared) photos.push({id:'coast',path:'coast',mine:true})
    if (shared || (i===0 && screen==='photo')) photos.push({id:'peer',path:'peer',mine:false})
    const coordinates = [{latitude:37.5516,longitude:126.914},{latitude:37.5492,longitude:126.9105},{latitude:37.5478,longitude:126.9164}]
    return {
        ...coordinates[i],id:String(i),category:['cafe','activity','activity','restaurant','activity','cafe',
            'restaurant','cafe','activity'][i % names.length] as Place['category'],
        name:names[i % names.length],address:'서울 마포구 합정동 '+(i+24),region:'서울 마포구',
        mine:i !== 25,partner:i !== 26 || screen.startsWith('push'), kind:candidate ? 'candidate':'visited',
        date:candidate || (i===0 && screen==='undated') ? null : dayInKorea(Date.now()-86400000*i),
        recordedAt:new Date(Date.now()-86400000*(i+1)).toISOString(),
        version:1,thumbnail:null,myRated,partnerRated,photos,canUndo:!myRated && !partnerRated && !photos.length,
        myReview:myRated ? review(4.5,'창가에 오래 앉아 있고 싶었어.') : null,
        partnerReview:myRated && partnerRated ? review(5,'해 질 때 또 오자.') : null,
        average:myRated && partnerRated ? 4.8:null,commonTags:myRated && partnerRated ? ['조용해요'] : [],
    }
}

export const fixtures = (screen:string,first=false):Api => {
    const switches = new URLSearchParams(typeof window==='undefined'?'':window.location.search)
    let refreshReads=0
    let uploadCount=0, coverCount=0, orderCount=0, locationReads=0
    const tracePhoto=(action:string,photoId:unknown,version:unknown)=>{
        if(typeof window!=='undefined') window.dispatchEvent(new CustomEvent('qa-photo',{detail:{action,photoId,version}}))
    }
    let coupleName = first ? '' : '산책단'
    let pair:PairState | undefined = first
        ? {ready:false,startedOn:null,guide:'new',revision:0,pet:null} : undefined
    let places = Array.from({length:screen === 'empty' ? 0 : 27}, (_,i) => sample(i,screen))
    if(switches.has('tidy') && screen==='compare') {
        places[0]={...places[0],name:'소담',photos:[{id:'coast',path:'sodam',mine:true},{id:'peer',path:'cake',mine:false}],
            myReview:review(4.5,'처음 왔던 날에도 날씨가 좋았어.')}
    }
    if (screen === 'perf' || screen === 'perf-feed') {
        places = Array.from({length:400}, (_,i) => ({
            ...sample(i < 200 ? 0 : 24,'home'), id:String(i), name:'테스트 장소 '+(i+1),
            category: (['restaurant','cafe','activity'] as const)[i%3],
            date:i < 200 ? dayInKorea(Date.now()-86400000*i) : null,
            latitude:37.5516 + i*.0001,longitude:126.914 + i*.0002,
            photos:[{id:String(i),path:'perf-'+i,mine:true}],
        }))
    }
    if (screen==='home' && switches.has('dayPick')) Object.assign(places[24],{name:'중앙떡볶이 공원점',providerId:'503',live:'found'})
    if (screen==='mixed-dates') places[1].date=null
    if (screen==='write' && switches.has('visitDate')) places[0].date=switches.get('visitDate')
    if (screen==='recent-review' || screen==='recent-pick') {
        places=screen==='recent-pick' ? [] : places.slice(0,3).map(place=>({...place,date:null}))
        const recent={...sample(screen==='recent-pick'?24:4,screen),date:null,
            recordedAt:new Date().toISOString(),name:'광안리 산책',region:'부산 수영구',
            address:'부산 수영구 광안해변로',latitude:35.1533,longitude:129.1186}
        places.push(recent)
    }
    // Exercise both sides of a provincial border in the local map QA route.
    if (screen === 'map') {
        places.slice(3,15).forEach((place,i) => {
            const daegu=i<9
            const region=daegu?'대구 중구':'경북 경산시'
            Object.assign(place,{
                region, address:region, name:(daegu?'동성로':'경산')+' 산책 '+(daegu?i+1:i-8),
                longitude:(daegu?128.593:128.737)+(i%3)*.004,
                latitude:daegu?35.865+Math.floor(i/3)*.004:35.826,
            })
        })
    }
    const milestone = /^growth(1|3|10|20)$/.exec(screen)
    if (milestone) places = [...places.slice(0, Number(milestone[1])-1), sample(24,screen)]
    const xpDemo = /^xp(\d+)?(?:-(dog|cat|bear|hamster|mochi))?$/.exec(screen)
    const base = milestone ? ({'1':0,'3':40,'10':160,'20':340} as Record<string,number>)[milestone[1]]
        : xpDemo ? Number(xpDemo[1] || '362') : 0
    if (xpDemo) pair = {ready:true,guide:'done',startedOn:null,revision:1,
        pet:{name:'모찌',species:(xpDemo[2] || 'cat') as PetSpecies,mine:true,accepted:true}}
    const sampleWeek = '2026-12-21'
    let growth:Growth|undefined = milestone || xpDemo ? {
        xp:base, revision:1, cherry:base>0, snack:!!xpDemo && base>0, item:'none', pose:'none',
        weekly:{visits:base>0?1:0,registered:base>0,reviewed:false,snacked:false},
        recent:base>0 ? [{kind:'visit',xp:20,week:sampleWeek},{kind:'register',xp:2,week:sampleWeek}] : []
    } : undefined
    let roundId:string | undefined
    if (screen==='journal') {
        const today = dayInKorea()
        const mealReview = (score:number,text:string):Review => ({...review(score,text),
            metrics:REVIEW_RATING_OPTIONS.restaurant.map(({label})=>({label,score}))})
        const meal = {...sample(0,'home'),venueId:'sodam',category:'restaurant' as const,
            myReview:{...mealReview(4.5,'둘이 나눠 먹으니 더 맛있었어.'),recommendation:'yes' as const},
            partnerReview:{...mealReview(5,'다음에도 여기서 점심 먹자.'),recommendation:'yes' as const},
            date:today,visitTime:'12:30',photos:[{id:'lunch',path:'sodam',mine:true}]}
        places[0]=meal
        Object.assign(places[1],{name:'오후커피',date:today,category:'cafe',visitTime:'14:10',
            photos:[{id:'sweet',path:'cake',mine:true},{id:'croissant',path:'bakery',mine:true}]})
        places[9]={...meal,id:'9',date:places[9].date,visitTime:'13:00',photos:[{id:'earlier',path:'sodam',mine:true}],
            memo:'첫 방문',myReview:mealReview(4,'여기 또 오자.'),partnerReview:mealReview(5,'맛있었어.'),average:4.5}
    }
    if (screen==='care' || screen==='journal') {
        const query = new URLSearchParams(typeof window==='undefined' ? '' : window.location.search)
        const species = (['dog','cat','bear','hamster','mochi'] as const).find(name=>query.get('species')===name) ?? 'cat'
        const milk = query.get('milk')==='1'
        pair = {ready:true,guide:'done',startedOn:screen==='journal'?'2025-12-10':null,revision:1,pet:{name:'모찌',species,mine:true,accepted:true}}
        growth = {
            seat:0,pet:{name:'모찌',species,configured:true},
            partner:{pet:{name:'두리',species:'dog',configured:true},item:'camera',pose:'none',xp:198,reaction:'wiggle'},
            xp:190,revision:1,outfitVersion:1,cherry:true,snack:true,item:'cherry',pose:'none',asleep:false,
            weekly:{visits:1,registered:true,reviewed:false,snacked:false},recent:[],gifts:[],milkDays:2,visitsForRice:1,
            care:{date:Math.floor((Date.now()+9*3600000)/86400000),actor:0,kind:milk?'milk':'cookie',
                day:{cookie:milk?1:null,milk:false,special:[false,false],events:milk?[{actor:1,kind:'cookie'}]:[]}},
        }
    }
    let status:Result['status'] = screen === 'locked' || screen === 'deleting' ? screen : screen === 'push-locked' ? 'locked' : 'active'
    let displayName = '윤서'
    let listFailed = false
    let listRecovered = false
    const searchName = () => lastSearch.slice(lastSearch.indexOf(' ')+1)
    const selectedHit = (): Hit => freeSearchHits.get(lastSearch) ?? (searchName()==='분류모름'
        ? {...searchHit,category:null,categoryHint:'기타'}
        : searchName()==='카페' ? {...searchHit,category:'cafe',categoryHint:'카페'}
        : searchName()==='영화관' ? {...searchHit,category:'activity',categoryHint:'영화관'}
        : searchHit)
    const demoBranches = (name:string):Hit[] => ['',' 중앙점',' 공원점',' 시장점'].map((suffix,i)=>({
        ...searchHit,providerId:String(501+i),name:name+suffix,
        roadAddress:'대구 '+['중앙로 18','달구벌대로 42','달성로 16','수성로 27'][i],
    }))
    // Local-only search scenarios for pagination, overlaps and failed requests.
    let pageFailed = false
    const pageHit = (id: number): Hit => ({
        ...searchHit, providerId:String(1000 + id), name:'산책길 카페 ' + id, category:'cafe', categoryHint:'음식점 > 카페',
    })
    const medical = {...searchHit, providerId:'999', name:'산책길 의원', category:null, categoryHint:'의료,건강 > 병원'}
    const searchPages = async (text:string, page:number):Promise<Result> => {
        if (text==='병원') return {ok:true,hits:[medical]}
        if (text==='앞장없음' && page===1) return {ok:true,hits:[medical],nextPage:2}
        if (text==='재시도목록' && page===2 && !pageFailed) {
            pageFailed=true
            return {ok:false,error:'unavailable'}
        }
        if (text==='느린목록' && page===2) await new Promise(resolve=>setTimeout(resolve,900))
        const hits = Array.from({length:12},(_,i)=>pageHit((page-1)*12+i+1))
        if (page>1) hits.unshift(pageHit((page-1)*12))
        if (page===1) hits.unshift(medical)
        return {ok:true,hits,nextPage:page<3?page+1:undefined,
            matches:page===2?[{id:'0',kind:'visited',version:1,name:'소담',providerId:'1014',address:searchHit.address}]:[]}
    }
    let lastSearch = ''
    let checkedAddress = ''
    let lookupFailed = false
    const start = Date.now()
    if (screen.startsWith('push')) pair = {ready:true,guide:'done',startedOn:'2025-12-10',revision:3,
        pet:{name:'두리',species:'cat',mine:false,accepted:false}}
    let attempts = 0
    const migrate = screen === 'push-migrate'
    let notifications: PushState = {
        android:migrate ? {canPair:true, bound:false, userId:'qa'} : undefined,
        enabled:migrate, kinds:[1,2,3], permission:screen==='push-blocked' ? 'denied' : migrate || screen==='push-granted' ? 'granted' : 'default',
        subscribed:migrate, unread:[
            {id:'a',kind:1,target:'24'},
            {id:'b',kind:2,target:'1'},
            {id:'c',kind:3,target:'4'},
            {id:'d',kind:3,target:'8'},
            {id:'f',kind:1,target:'26'},
            {id:'g',kind:2,target:'5'},
            {id:'e',kind:5,target:'25'},
        ],
    }
    const api:Api & {qaDayTimes:(items:{id:string;time:string|null}[])=>void} = {
        qaDayTimes:items=>{
            for (const {id,time} of items) {
                const record=places.find(p=>p.id===id)
                if(record){record.visitTime=time;record.version++}
            }
        },
        push:screen.startsWith('push') ? {
            getPushState:async () => {
                if (screen==='push-recovery' && !notifications.subscribed) {
                    notifications={...notifications, permission:typeof Notification !== 'undefined' && Notification.permission==='granted'
                        ? 'granted' : 'denied'}
                }
                return notifications
            },
            savePushSettings:async (enabled,kinds,_state,transfer) => {
                await new Promise(resolve=>setTimeout(resolve,250))
                if (screen==='push-denied' && !attempts++) return notifications
                if (screen==='push-error') throw new Error('fixture')
                if (transfer && notifications.android) notifications.android.bound = true
                notifications={...notifications,enabled,kinds,subscribed:enabled,permission:'granted'}
                return notifications
            },
            markPushRead:async ids => {
                notifications={...notifications,unread:notifications.unread.filter(evt=>!ids.includes(evt.id))}
            },
            openPush:async id => {
                const [value,...targets]=id.split('-')
                const kind=Number(value)
                return [1,2,3,6,7].includes(kind) ? {kind,targets}:null
            },
            viewAnniversary:async () => {},
        } : undefined,
        photo: path => path==='sodam'?sodam.src:path==='cake'?cake.src:path==='bakery'?bakery.src:
            screen.startsWith('perf') ? '/push-icon.png?photo='+path : 'data:image/svg+xml,' + encodeURIComponent(path==='peer' ?
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">' +
            '<path fill="#d1ecf1" d="M0 0h300v300H0z"/><circle cx="91" cy="110" r="39" fill="#fffde0"/>' +
            '<path fill="#74a899" d="M0 190L160 86l140 97v117H0z"/><path fill="#427878" d="M0 125l300 86v89H0z"/>' +
            '<path fill="#9bceda" d="M0 186h300v114H0z"/></svg>' :
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">' +
            '<path fill="#ffdcca" d="M0 0h300v300H0z"/><circle cx="214" cy="107" r="48" fill="#fff4b2"/>' +
            '<path fill="#e46d75" d="M0 110Q50 73 112 144L170 170H0Z"/>' +
            '<path fill="#915f93" d="M0 158H300V300H0Z"/>' +
            '<path stroke="#ffd59f" stroke-linecap="round" stroke-width="6" d="M160 174h89m-59 14h34m-8 15h26m-61 22h34m-9 18h14"/>' +
            '<path stroke="#6f3c63" stroke-width="4" fill="none" d="M53 56q10-5 20 6 5-16 19-15"/></svg>')+
            (path.length===36?'#'+path:''),
        logout: async () => { window.location.assign('/dev/v2-qa?screen=empty') },
        upload: async data => {
            if (switches.has('slowUpload')) await new Promise(resolve=>setTimeout(resolve,650))
            const item=places.find(p=>p.id===data.get('id'))
            if(!item)return {ok:false,error:'unavailable'}
            if(switches.has('uploadFail') && ++uploadCount===2) return {ok:false,error:'unavailable'}
            if ((item.photos??[]).filter(photo=>photo.mine).length>=10) return {ok:false,error:'photo_limit'}
            const path=crypto.randomUUID()
            item.photos=[...item.photos??[],{id:path,path,mine:true,shareIncluded:false,
                capturedOn:data.get('capturedOn')?.toString()}]
            if (item.kind==='visited') item.canUndo=false
            item.version++
            tracePhoto('upload',path,item.version)
            return {ok:true,photoId:path}
        },
        search: async (query,page=1) => {
            lastSearch = query.trim()
            if(switches.has('freeSearch'))window.dispatchEvent(new CustomEvent('qa-search',{detail:lastSearch}))
            const name = searchName()
            if (name.startsWith('중앙떡')) return {ok:true, hits:demoBranches(name),
                matches:places.filter(p=>p.kind==='candidate' && p.providerId==='503').map(p=>({
                    id:p.id,version:p.version,kind:p.kind,providerId:p.providerId ?? null,name:p.name,address:p.address,
                }))}
            if (['페이지목록','앞장없음','재시도목록','느린목록','병원'].includes(name)) return searchPages(name,page)
            return {ok:true, hits:name === '없음' ? [] : [selectedHit()]}
        },
        locate:async input => {
            if (Object.keys(input).length !== 1) return {ok:false,error:'invalid'}
            const street = input.address.replace(/^대구 /,'')
            if (street === '재시도 12' && !lookupFailed) {
                lookupFailed=true
                return {ok:false,error:'unavailable'}
            }
            if (street === '동명 12') return {ok:false,error:'ambiguous'}
            if (street === '지연') await new Promise(resolve=>setTimeout(resolve,600))
            else if (!/\d/.test(input.address)) return {ok:false,error:'invalid'}
            checkedAddress=input.address
            return {ok:true,location:{...building,address:checkedAddress}}
        },
        run:async (action,input={}) => {
            if (action==='detail' && switches.has('slowDetail')) await new Promise(resolve=>setTimeout(resolve,850))
            if(action==='state' && switches.has('pullTest')){
                const count=++refreshReads
                document.documentElement.dataset.stateReads=String(count)
                if(count>1)await new Promise(resolve=>setTimeout(resolve,750))
                if(count===2 && switches.get('pullTest')==='error')return {ok:false,error:'rate_limit'}
            }
            if (action === 'state' && listFailed) listRecovered = true
            if (action === 'state') return {
                ok:true,status,coupleId:'qa',name:coupleName,pair,growth,
                self:{id:'qa',email:'qa@example.test',displayName,avatarUrl:null},
                partner:{displayName:'지우',avatarUrl:screen==='couple-avatar'?'https://profile.example.invalid/avatar.svg':null},
                now:new Date().toISOString(),requestedAt:new Date(start).toISOString(),
                deleteAfter:new Date(start + 604800000).toISOString(),
            }
            if (growth && (action==='snack' || action==='equip')) {
                if (input.revision!==growth.revision || input.coupleId!=='qa') return {ok:false,error:'conflict'}
                if (growth.care) {
                    if (action==='snack') {
                        const next = careAction(growth,input,roundId)
                        if (!next) return {ok:false,error:'conflict'}
                        if (input.kind==='play' && typeof input.roundId==='string') roundId=input.roundId
                        growth = next
                        return {ok:true,revision:growth.revision}
                    }
                    if (input.outfitVersion!==growth.outfitVersion || ((input.item==='pudding' || input.item==='crown') &&
                        !growth.gifts?.includes(input.item))) return {ok:false,error:'conflict'}
                    growth = {...growth,outfitVersion:(growth.outfitVersion ?? 0)+1}
                }
                if (action==='snack') {
                    if (!growth.snack) return {ok:false,error:'conflict'}
                    growth={...growth,snack:false,xp:growth.xp+2,revision:growth.revision+1,
                        weekly:{...growth.weekly,snacked:true},
                        recent:[{kind:'snack',xp:2,week:sampleWeek},...growth.recent].slice(0,8)}
                } else growth={...growth,item:input.item as Growth['item'],pose:input.pose as Growth['pose'],
                    reaction:(input.reaction as Growth['reaction']) ?? growth.reaction,revision:growth.revision+1}
                return {ok:true}
            }
            if (pair && action === 'guide') {
                pair = {...pair,guide:input.guide==='done' ? 'done' : 'skipped'}
                return {ok:true}
            }
            if (pair && (action === 'pairSettings' || action === 'proposePet' || action === 'acceptPet')) {
                if (input.coupleId !== 'qa' || input.revision !== pair.revision) return {ok:false,error:'conflict'}
                const revision = pair.revision+1
                if (action === 'pairSettings') {
                    coupleName = String(input.name)
                    const startedOn = typeof input.startedOn === 'string' ? input.startedOn : null
                    pair = {...pair,ready:true,startedOn,revision}
                } else if (action === 'proposePet' && !pair.pet?.accepted) {
                    pair = {...pair,revision,pet:{name:String(input.name),species:input.species as PetSpecies,mine:true,accepted:false}}
                } else return {ok:false,error:'conflict'}
                return {ok:true}
            }
            if (action === 'disconnect') status='locked'
            if (action === 'restore') status='active'
            if (action === 'profile') displayName=String(input.displayName)
            if (action === 'list') {
                if (screen === 'error' && !listRecovered) {
                    listFailed = true
                    return {ok:false,error:'unavailable'}
                }
                const filtered = places.filter(p => p.kind === input.kind &&
                    (!input.category || p.category === input.category) &&
                    (!input.region || p.region === input.region) &&
                    (input.filter === 'all' || input.filter === 'unrated' && !p.myRated ||
                    input.filter === 'both' && p.mine && p.partner ||
                    input.filter === 'mine' && p.mine && !p.partner ||
                    input.filter === 'partner' && !p.mine && p.partner))
                const offset = Number(input.offset)
                return {ok:true,items:filtered.slice(offset,offset+20).map(visiblePlace),total:filtered.length,
                    counts:{visited:places.filter(p=>p.kind==='visited').length,
                        candidate:places.filter(p=>p.kind==='candidate').length,legacy:0},
                    hasMore:offset+20<filtered.length,
                    regions:screen==='map'?['서울 마포구','대구 중구','경북 경산시','지역 미상']:['서울 마포구','지역 미상']}
            }
            if (action==='match') {
                const term=String(input.name ?? '').trim()
                return {ok:true,matches:places.filter(item=>!!term && item.name.includes(term))
                    .filter((item,index,all)=>all.findIndex(match=>(match.venueId ?? match.id)===(item.venueId ?? item.id))===index)
                    .map(p=>({
                    id:p.id,version:p.version,kind:p.kind,providerId:p.providerId ?? null,name:p.name,address:p.address,
                }))}
            }
            if (action==='register' && input.revisitId) {
                const origin=places.find(item=>item.id===input.revisitId && item.kind==='visited')
                if(!origin) return {ok:false,error:'not_found'}
                if(origin.version!==input.version) return {ok:false,error:'conflict'}
                const venueId=origin.venueId ?? origin.id
                const existing=places.find(p=>(p.venueId ?? p.id)===venueId && p.date===input.date)
                if(existing) return {ok:false,error:'same_day',id:existing.id}
                const id=crypto.randomUUID()
                places.unshift({...origin,id,venueId,version:1,recordedAt:new Date().toISOString(),
                    date:input.date as string|null,visitTime:input.visitTime as string|undefined,memo:String(input.memo ?? ''),
                    fromCandidate:false,canUndo:true,photos:[],thumbnail:null,myReview:null,partnerReview:null,
                    myRated:false,partnerRated:false,preview:'',partnerPreview:'',average:null,
                    myRating:null,partnerRating:null,commonTags:[]})
                return {ok:true,id,kind:'visited'}
            }
            if (action === 'register') {
                const selected = 'providerId' in input
                const hit = searchName().startsWith('중앙떡') && selected
                    ? demoBranches(searchName()).find(row=>row.providerId===input.providerId) ?? searchHit
                    : searchName()==='페이지목록' && selected ? pageHit(Number(input.providerId)-1000) : selectedHit()
                const autoCategory = selected && input.autoCategory === true
                const category = autoCategory ? hit.category : input.category
                if ('pin' in input || 'userAddress' in input || 'userName' in input ||
                    (autoCategory && 'category' in input) || (!selected && 'autoCategory' in input) ||
                    (category !== 'restaurant' && category !== 'activity' && category !== 'cafe' && category !== 'pending')) {
                    return {ok:false,error:'invalid'}
                }
                if (selected) {
                    if ('resolved' in input || !lastSearch || input.query !== lastSearch ||
                        Object.entries(hit).some(([key,value])=>!['category','latitude','longitude'].includes(key) && input[key] !== value)) {
                        return {ok:false,error:'invalid'}
                    }
                } else if ((input.resolved === false ? input.address !== input.userRegionCode :
                    input.resolved !== true || !checkedAddress || input.address !== checkedAddress) || !input.name ||
                    'query' in input || 'latitude' in input || 'longitude' in input) return {ok:false,error:'invalid'}
                const duplicate=selected && places.find(p=>p.providerId===hit.providerId)
                if (duplicate) return {ok:false,id:duplicate.id,error:duplicate.kind==='visited'?'visited':'existing_candidate'}
                const point = selected ? hit : input.resolved ? building : undefined
                const userPlaceName = String(input.userPlaceName ?? input.name)
                const userRegionCode = String(input.userRegionCode ?? '')
                const kind = input.kind==='visited' ? 'visited' : 'candidate'
                const id = crypto.randomUUID()
                places.unshift({...sample(0,'detail'),id,recordedAt:new Date().toISOString(),
                    name:userPlaceName,userPlaceName,userRegionCode,visitTime:input.visitTime as string|undefined,
                    liveName:selected ? hit.name : undefined,address:selected ? hit.roadAddress : String(input.address),
                    category,autoCategory,categoryDeferred:category==='pending',providerId:selected?hit.providerId:undefined,live:'found',
                    myReview:null,myRated:false,partnerRated:false,partnerReview:null,photos:[],thumbnail:null,average:null,
                    kind,date:kind==='visited'?input.date as string|null:null,partner:false,mine:true, memo:String(input.memo??''),
                    region:userRegionCode,latitude:point?.latitude,longitude:point?.longitude})
                if(switches.has('freeSearch'))window.dispatchEvent(new CustomEvent('qa-place-saved',{
                    detail:{kind,userPlaceName,userRegionCode,providerId:places[0].providerId,query:input.query},
                }))
                return {ok:true,id,kind}
            }
            const item = places.find(p=>p.id===input.id)
            if (item) {
                if (action==='detail' && switches.has('lazyPin')) {
                    const requested=input.location===true
                    if(requested) locationReads++
                    window.dispatchEvent(new CustomEvent('qa-location',{detail:{requested,id:item.id}}))
                    const found=requested && locationReads>1
                    return {ok:true,tags,place:{...visiblePlace(item),live:!requested?'loading':found?'found':'missing',
                        providerId:'101',name:'우리 식당',userPlaceName:'우리 식당',
                        address:found?searchHit.roadAddress||'':'',latitude:found?searchHit.latitude:undefined,
                        longitude:found?searchHit.longitude:undefined}}
                }
                if (action === 'detail') return {ok:true,place:{...visiblePlace(item),
                    visits:places.filter(p=>p.kind==='visited' && (p.venueId ?? p.id)===(item.venueId ?? item.id))
                        .map(visiblePlace).map(p=>({id:p.id,date:p.date,visitTime:p.visitTime,thumbnail:p.thumbnail,
                            memo:p.memo,preview:p.myReview?.comment,average:p.average,myRating:p.myReview?.rating}))
                        .sort((a,b)=>(b.date ?? '').localeCompare(a.date ?? ''))
                },tags:screen==='restaurant' || (screen==='journal' && item.category==='restaurant')
                    ? REVIEW_TAG_OPTIONS.restaurant.map(({label},id)=>({label,id:String(id)}))
                    : tags}
                if (action === 'interest') {
                    if (!input.value && !item.partner && !input.confirmed) return {ok:false,error:'confirm_removal'}
                    item.mine=!!input.value
                    if (!item.mine && !item.partner) places=places.filter(p=>p!==item)
                }
                if(action==='updatePlace'){
                    if (input.photoConsents) {
                        if (input.version!==item.version) return {ok:false,error:'conflict'}
                        const next=input.photoConsents as Record<string,boolean>
                        if (Object.keys(next).some(id=>!item.photos?.some(photo=>photo.id===id && photo.mine)))
                            return {ok:false,error:'invalid'}
                        item.photos=item.photos?.map(photo=>({...photo,
                            shareIncluded:next[photo.id]??photo.shareIncluded,
                            cover:input.photoId ? input.photoId===photo.id : photo.cover}))
                        if (input.photoId) item.thumbnail=item.photos?.find(p=>p.cover)?.path ?? null
                    }
                    if ('date' in input && places.some(p=>p.id!==item.id && (p.venueId ?? p.id)===(item.venueId ?? item.id)
                        && p.date===input.date)) return {ok:false,error:'same_day'}
                    if ('date' in input) item.date=input.date as string|null
                    if (!item.date) item.visitTime=null
                    else if ('visitTime' in input) item.visitTime=input.visitTime as string|null
                    if ('pin' in input) Object.assign(item,input.pin??{latitude:null,longitude:null})
                    if ('memo' in input) item.memo=String(input.memo)
                }
                if(action==='orderPhotos'){
                    tracePhoto('orderPhotos',input.photoIds,input.version)
                    if(switches.has('orderConflict') && ++orderCount===1) item.version++
                    if(input.version!==item.version) return {ok:false,error:'conflict'}
                    const visible=visiblePlace(item).photos??[]
                    const ids=input.photoIds as string[]
                    if(ids.length!==visible.length || new Set(ids).size!==ids.length || visible.some(p=>!ids.includes(p.id)))
                        return {ok:false,error:'invalid'}
                    const ordered=visible.slice().sort((a,b)=>Number(!!b.cover)-Number(!!a.cover)||ids.indexOf(a.id)-ids.indexOf(b.id))
                    item.photos=[...ordered,...item.photos?.filter(p=>!ids.includes(p.id))??[]]
                    item.thumbnail=ordered[0].path
                }
                if (action==='setCover') {
                    tracePhoto('setCover',input.photoId,input.version)
                    if (switches.has('coverConflict') && ++coverCount===1) {
                        item.thumbnail=item.photos?.find(p=>p.id!==input.photoId)?.path ?? null
                        item.version++
                    }
                    const cover=visiblePlace(item).photos?.find(photo=>photo.id===input.photoId)
                    if (!cover) return {ok:false,error:'not_found'}
                    if (input.version!==item.version) return {ok:false,error:'conflict'}
                    item.thumbnail=cover.path
                    item.photos=item.photos?.map(p=>({...p,cover:p.id===cover.id}))
                }
                if (action==='deletePhoto') {
                    if (!item.photos?.some(photo=>photo.mine && photo.id===input.photoId)) return {ok:false,error:'not_found'}
                    item.photos=item.photos.filter(photo=>photo.id!==input.photoId)
                    item.canUndo=!item.myRated && !item.partnerRated && !item.photos.length
                }
                if (action === 'visit') {
                    if (item.kind==='candidate') {
                        item.fromCandidate=true
                        places=[item,...places.filter(p=>p!==item)]
                    }
                    if (growth) growth={...growth,cherry:true,xp:growth.xp+20,revision:growth.revision+1}
                    item.kind='visited'
                    item.date=input.date as string|null
                    item.visitTime=input.visitTime as string|null
                }
                if (action === 'undo') {
                    if (item.fromCandidate) item.kind='candidate'
                    else places=places.filter(p=>p!==item)
                }
                if (action === 'review' || action === 'deleteReview') {
                    const consents = input.photoConsents as Record<string,boolean> | undefined
                    item.photos = item.photos?.map(photo => photo.mine
                        ? {...photo,shareIncluded:action==='review' && consents?.[photo.id]===true} : photo)
                    if (action==='review' && item.autoCategory) {
                        const metrics=input.metrics as Review['metrics']
                        item.category=input.reviewMode==='simple' ? input.reviewCategory as Place['category'] : metrics.some(m=>m.label==='커피맛')?'cafe':metrics.some(m=>m.label==='맛')?'restaurant':'activity'
                        item.autoCategory=false
                    }
                    if (action==='review' && !item.myRated) item.recordedAt=new Date().toISOString()
                    item.myRated=action==='review'
                    item.myReview=item.myRated ? {...review(Number(input.rating),String(input.comment)),tagIds:input.tagIds as string[],metrics:input.metrics as Review["metrics"],
                        recommendation:input.recommendation as Review['recommendation'], reason:input.reason as Review['reason'],shareComment:input.shareComment===true} : null
                    item.myRating=item.myReview?.rating
                    item.preview=item.myReview?.comment
                    item.partnerReview=item.myRated && item.partnerRated ? review(5,'해 질 때 또 오자.') : null
                    item.partnerRating=item.partnerReview?.rating
                    item.partnerPreview=item.partnerReview?.comment
                    item.average=item.partnerReview ? Math.round((Number(input.rating)+5)*5)/10 : null
                    item.canUndo=!item.myRated && !item.partnerRated && !item.photos?.length
                    item.commonTags=item.partnerReview && item.myReview?.tagIds.includes('0')?['조용해요']:[]
                }
                item.version++
            }
            return {ok:true}
        },
    }
    // verify-place-load intercepts the feed. The fake identity cannot read production rows.
    if (screen === 'perf-feed') {
        const lookup = sessionLookup(api.run)
        return {...api,run:lookup.run,list:lookup.list,demand:lookup.demand}
    }
    return api
}
