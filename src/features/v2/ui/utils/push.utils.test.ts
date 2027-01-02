import { describe, expect, it } from 'vitest'
import type { PushItem } from '../../pushClient'
import type { Place } from '../../types'
import { ALL_PUSH_KINDS, PUSH_GROUPS } from '../const/push.const'
import { inboxPreview, notificationTime, inboxRows, detailActivity, hasNew, matchesSeen, newActivities, pushEntry, reconcileReads, reviewBatch, unreadReviews } from './push.utils'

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

it('shows elapsed time across midnight and year changes without a calendar date',()=>{
    const now=Date.parse('2027-01-01T00:01:00+09:00')
    const label=(seconds:number)=>notificationTime(new Date(now-seconds*1000).toISOString(),now)
    expect(label(59)).toBe('방금')
    expect(label(60)).toBe('1분 전')
    expect(label(3599)).toBe('59분 전')
    expect(label(3600)).toBe('1시간 전')
    expect(label(86399)).toBe('23시간 전')
    expect(label(86400)).toBe('1일 전')
    expect(label(86400*13)).toBe('13일 전')
    expect(notificationTime(undefined,now)).toBeNull()
    expect(notificationTime('invalid',now)).toBeNull()
})

it('previews only unlocked reviews and keeps names separate for bold display',()=>{
    const subject={...visit('a',false,true),partnerPreview:'좋은   저녁',partnerRating:4,preview:'내 후기'}
    expect(inboxPreview({id:'a',kind:2,subject},'봄').line[0]).toEqual({bold:'봄'})
    expect(inboxPreview({id:'a',kind:3,subject},'봄').quote).toBeUndefined()
    subject.myRated=true
    expect(inboxPreview({id:'a',kind:3,subject},'봄').quote).toBe('좋은 저녁')
    subject.partnerPreview=' '
    expect(inboxPreview({id:'a',kind:3,subject},'봄').line).toContain('4.0점을 남겼어요.')
})
it('supports non-place activity and emphasizes both nicknames',()=>{
    const rows=inboxRows([8,9,10].map(kind=>event(kind,null)),[],[])
    expect(rows.map(r=>r.kind)).toEqual([8,9,10])
    expect(inboxPreview(rows[1],'준이',{priorName:'준돌',changedName:'준이'}).line)
        .toEqual([{bold:'준돌'},'님이 닉네임을 ‘',{bold:'준이'},'’로 바꿨어요.'])
    for(const [name,ending] of [['봄','으로'],['준돌','로'],['준이','로']])
        expect(inboxPreview(rows[1],'봄',{priorName:'하루',changedName:name}).line.at(-1)).toBe('’'+ending+' 바꿨어요.')
    for(const row of rows)expect(inboxPreview(row,'준돌').line[0]).toEqual({bold:'준돌'})
})
it('keeps anniversary wording current across Seoul midnight',()=>{
    const row={id:'a',kind:6} as const
    const meta={milestoneDay:'2027-01-01',revision:0}
    const midnight=Date.parse('2027-01-01T00:00:00+09:00')
    expect(inboxPreview(row,'봄',meta,midnight-1).line[0]).toBe('내일은 ')
    expect(inboxPreview(row,'봄',meta,midnight).line[0]).toBe('오늘은 ')
    expect(inboxPreview(row,'봄',meta,midnight).line[2]).toEqual({bold:'100일'})
    expect(inboxPreview(row,'봄',{...meta,revision:2},midnight+86400000).line[1]).toEqual({bold:'2주년'})
})
