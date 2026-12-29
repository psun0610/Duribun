'use server'

import { isId } from '../gateway'
import { prepareLookups, resolveLookups } from '../live'
import type { Place } from '../types'
import { REGION_NAMES } from '../ui/const/map.const'
import { commands, type Command, type Params, type Post, type Reply } from './model'
import { socialStore, type Raw } from './store'

const fail=(error='unavailable'):Reply=>({ok:false,error})

function lookup(row:Raw,term=row._query):Place {
    return {id:row.id,liveQuery:term,providerId:row._provider,userRegionCode:row._region,
        userPlaceName:'local',name:'',address:'',region:'',category:'pending',kind:'visited',
        date:null,version:0,mine:false,partner:false,myRated:false,partnerRated:false,thumbnail:null}
}

function exposed(raw:Raw,match:Place):Post[] {
    if (match.live!=='found' || !match.liveName) return []
    const {_provider,_region,_query,...safe}=raw
    if (match.providerId!==_provider || match.userRegionCode!==_region || !_query) return []
    if (!safe.average && !safe.photos.length && !safe.tags.length &&
        !safe.reviews.some(r=>r.vote || r.comment || r.scores?.length)) return []
    return [{...safe,name:match.liveName,address:match.address}]
}

function safe(result:Omit<Reply,'cards'>):Reply {
    const {ok,error,title,intro,handle,scope,fields,partner,partnerFields,excluded,more,code,people,source,saved,publishedScope,publishedFields,manual,placeTitle,complete}=result
    return {ok,error,title,intro,handle,scope,fields,partner,partnerFields,excluded,more,code,people,source,saved,publishedScope,publishedFields,manual,placeTitle,complete}
}

export async function socialAction(space:string,action:Command,input:Params={}):Promise<Reply> {
    try {
        if (!commands.includes(action) || !input || typeof input!=='object' ||
            Array.isArray(input) || JSON.stringify(input).length>1800) return fail('invalid')
        const db=await socialStore(space)
        if (!db) return fail('expired')
        if (action==='settings' && input.inspect===true && isId(input.entry)) {
            const params={entry:input.entry,inspect:true}
            const before=await db('settings',params)
            if (!before.ok || !before.card?.mine) return safe(before)
            const match=lookup(before.card)
            await resolveLookups(prepareLookups([match],new Set()))
            const after=await db('settings',params)
            const current=after.card
            if (!after.ok || !current?.mine || current.id!==before.card.id || current._query!==before.card._query)
                return safe(after)
            return {...safe(after),projection:exposed(current,match)[0]}
        }
        if (action==='feed') {
            const params={mine:input.mine===true,offset:Math.max(0,Number(input.offset)||0),
                ...(isId(input.handle)?{handle:input.handle}:{})}
            const before=await db('feed',params)
            if (!before.ok || !before.cards) return fail(before.error)
            const targets=before.cards.map(row=>lookup(row))
            if (!targets.length) return {ok:true,cards:[],more:false}
            const limited=await resolveLookups(prepareLookups(targets,new Set()))
            if (limited) return fail()
            // Permissions and source may have changed while waiting for Kakao.
            const after=await db('feed',params)
            if (!after.ok || !after.cards) return fail(after.error)
            const cards=after.cards.flatMap(card=>{
                const i=before.cards!.findIndex(row=>row.id===card.id && row._query===card._query)
                return i<0 ? [] : exposed(card,targets[i])
            })
            return {ok:true,cards,more:before.cards.length===6}
        }
        if (action==='pick') {
            const {post,area,label}=input
            if (!isId(post) || typeof label!=='string' || !label.trim() || label.trim().length>76 ||
                typeof area!=='string' || !REGION_NAMES.includes(area)) return fail('invalid')
            const result=await db('card',{post})
            if (!result.ok || !result.card) return fail(result.error)
            const card=result.card
            if (area!==card._region) return fail('unmatched')
            const match=lookup(card,area+' '+label.trim())
            if (await resolveLookups(prepareLookups([match],new Set()))) return fail()
            if (!exposed(card,match).length) return fail('unmatched')
            return safe(await db('pick',{post,area,label:label.trim(),provider:card._provider}))
        }
        if (['accept','preview'].includes(action) && !/^H[A-F0-9]{5}$/.test(input.code || '')) return fail('code')
        // Passing an unconstrained object to SQL would make internal selectors
        // addressable. Only public parameters survive this allow list.
        const {entry,post,handle,code,scope,fields,excluded,title,intro}=input
        return safe(await db(action,{entry,post,handle,code,scope,fields,excluded,title,intro}))
    } catch {return fail()}
}
