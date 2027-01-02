import { describe, expect, it } from 'vitest'
import type { PushItem } from '../../pushClient'
import type { Place } from '../../types'
import { ALL_PUSH_KINDS, PUSH_GROUPS } from '../const/push.const'
import { inboxRows, detailActivity, hasNew, matchesSeen, newActivities, pushEntry, reconcileReads, reviewBatch, unreadReviews } from './push.utils'

const event = (kind: number, target: string | null): PushItem =>
    ({id:String(kind), kind, target})

const visit = (id: string, myRated: boolean, partnerRated: boolean): Place => ({
    id, kind:'visited', category:'cafe', name:'카페', address:'', region:'', thumbnail:null,
    date:null, mine:false, partner:false, version:1, myRated, partnerRated,
})

describe('PUSH-01 journal destinations', () => {
    it('offers three activity choices and a single anniversary switch for both reminders', () => {
        expect(ALL_PUSH_KINDS).toEqual([1,2,3,6])
        expect(PUSH_GROUPS[0].options[2][1]).toBe('둘이 쓴 후기')
        expect(PUSH_GROUPS[0].options[3][1]).toBe('기념일 알리기')
        expect(PUSH_GROUPS[0].options[3][3]).toContain('전날 저녁 7시와 당일 0시')
    })
    it('resolves only a server-approved target and reserves the form for 02', () => {
        expect(pushEntry(null)).toBeNull()
        expect(pushEntry({kind:3,targets:[]})).toBeNull()
        expect(pushEntry({kind:99,targets:['1']})).toBeNull()
        expect(pushEntry({kind:1,targets:['1']})).toMatchObject({id:'1',tab:'wish',write:false})
        expect(pushEntry({kind:2,targets:['2']})).toMatchObject({id:'2',tab:'home',write:true})
        expect(pushEntry({kind:3,targets:['3']})).toMatchObject({id:'3',tab:'home',write:false})
    })
    it('opens a collection for grouped activities and the current account for connection changes', () => {
        for (const kind of [1, 2, 3]) {
            const destination = pushEntry({kind,targets:['a','b']})
            expect(destination?.tab).toBe(kind === 1 ? 'wish' : 'home')
            expect(destination?.id).toBeUndefined()
        }
        for (const kind of [6,7]) expect(pushEntry({kind,targets:[]})?.tab).toBe('me')
    })
    it('does not re-open withdrawn or inaccessible reviews', () => {
        const visits = [visit('a',true,true),visit('b',false,true),visit('c',true,false),visit('d',true,true)]
        expect(detailActivity(visits[1])).toBe(2)
        expect(detailActivity(visits[0])).toBe(0)
        expect(detailActivity({...visits[0],kind:'candidate',partner:true,mine:false})).toBe('pick')
        expect(detailActivity({...visits[0],kind:'candidate',partner:true,mine:true})).toBe('pick')
        const targets = ['a','b','c','missing']
        expect(reviewBatch({kind:2,targets}, visits)).toEqual([visits[1]])
        expect(reviewBatch({kind:3,targets}, visits)).toEqual([visits[0]])
    })
    it('counts only unread, accessible pairs of reviews and removes exactly the visit opened', () => {
        const first: Place = {
            id:'a', kind:'visited', category:'cafe', name:'카페', address:'', region:'', thumbnail:null,
            date:null, mine:false, partner:false, version:1, myRated:true, partnerRated:true,
        }
        const second = {...first, id:'b'}
        const visits = [first, second, {...first, id:'c', myRated:false},
            {...first, id:'d', partnerRated:false}, {...first, id:'e'}]
        const events = [event(2,'c'),event(3,'b'),event(3,'a'),event(3,'a'),event(3,'d'),event(3,'missing')]
        const fresh = newActivities(events)
        expect(fresh.turns).toEqual(new Set(['c']))
        expect(hasNew(fresh,'home')).toBe(true)
        expect(hasNew(newActivities([event(3,'b')]),'home')).toBe(false)
        expect(unreadReviews(visits,fresh.reviews)).toEqual([second,first])
        expect(unreadReviews(visits,fresh.reviews,['a','e'])).toEqual([first])
        expect(unreadReviews(visits,fresh.reviews)).toEqual([second,first])
        const remaining = events.filter(item => !matchesSeen(item,{kind:3,target:'b'}))
        expect(unreadReviews(visits,newActivities(remaining).reviews)).toEqual([first])
        expect(unreadReviews(visits,new Set())).toEqual([])
    })
    it('drops confirmed reads from slow responses while preserving new events at the same visit', () => {
        const older = {...event(3,'place'), id:'old'}
        const newer = {...event(3,'place'), id:'new'}
        const state = {permission:'granted' as const, subscribed:true, enabled:true, kinds:[3], unread:[newer, older]}
        const confirmed = new Set(['old'])
        expect(reconcileReads(state, confirmed).unread).toEqual([newer])
        expect(reconcileReads(state, new Set()).unread).toEqual([newer, older])
        expect(reconcileReads({...state, unread:[]}, confirmed).unread).toEqual([])
    })
    it('only counts matching subjects without reviving retired destinations', () => {
        expect(matchesSeen(event(3,'a'),{kind:3,target:'a'})).toBe(true)
        expect(matchesSeen(event(3,'a'),{kind:2,target:'a'})).toBe(false)
        expect(matchesSeen(event(5,'a'),{kind:5,target:'b'})).toBe(false)
        expect(pushEntry({kind:4,targets:[]})).toBeNull()
        expect(pushEntry({kind:5,targets:['a','b']})).toBeNull()
    })
    it('reads only this candidate, independently of either heart',()=>{
        const items=[event(1,'a'),event(5,'a'),event(5,'b'),event(3,'a')]
        for(const mine of [false,true])for(const partner of [false,true]){
            const kind=detailActivity({...visit('a',false,false),kind:'candidate',mine,partner})
            const remaining=items.filter(item=>!matchesSeen(item,{kind,target:'a'}))
            expect(remaining).toEqual(items.slice(2))
            expect(hasNew(newActivities(remaining),'wish')).toBe(true)
            expect(hasNew(newActivities(remaining.slice(1)),'wish')).toBe(false)
        }
    })
    it('keeps unviewed items in their own tabs', () => {
        const unseen = newActivities([event(1,'a'),event(3,'b'),event(4,null),event(5,'c')])
        expect(unseen.picks).toEqual(new Set(['a','c']))
        expect(unseen.reviews).toEqual(new Set(['b']))
        expect(hasNew(unseen,'me')).toBe(false)
        expect(unseen.candidates).toEqual(new Set(['c']))
        expect(hasNew(unseen,'map')).toBe(false)
        expect(hasNew(newActivities([]),'home')).toBe(false)
    })
})

it('combines current notifications in server order and excludes revoked or stale targets',()=>{
    const visits=[visit('r',true,true),visit('t',false,true)]
    const candidates:Place[]=[{...visit('p',false,false),kind:'candidate',partner:true,mine:false},
        {...visit('both',false,false),kind:'candidate',partner:true,mine:true}]
    const events=[event(7,null),event(1,'both'),event(5,'p'),event(2,'t'),event(3,'r'),event(6,null),
        event(4,null),event(1,'p'),event(3,'t'),event(2,'r'),event(5,'removed')]
    expect(inboxRows(events,visits,candidates).map(row=>row.kind)).toEqual([7,1,5,2,3,6])
    expect(inboxRows(events,[],[]).map(row=>row.kind)).toEqual([7,6])
})
