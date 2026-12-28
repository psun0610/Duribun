import { describe, expect, it } from 'vitest'
import type { DailyCare } from '../types/careRoom.types'
import { careDate, dailyLogs, earnedCombo, insidePet } from './careRoom.utils'

describe('room care',()=>{
    it('uses the server day, including Sunday to Monday rollover',()=>{
        const sunday=Date.UTC(2026,11,27)/86400000
        expect(careDate(sunday)).toMatchObject({title:'12월 27일 일요일',food:'ice'})
        expect(careDate(sunday+1)).toMatchObject({title:'12월 28일 월요일',food:'chicken'})
        expect(Array.from({length:7},(_,i)=>careDate(sunday+1+i).label)).toEqual(
            ['치킨','피자','햄버거','도넛','바비큐','케이크','아이스크림'])
    })

    it('distinguishes the two partners and never infers a reward from playing alone',()=>{
        const day:DailyCare['day']={cookie:1,milk:true,special:[false,false],events:[
            {actor:1,kind:'play'},{actor:0,kind:'play'},{actor:1,kind:'play'},{actor:0,kind:'milk'},
        ]}
        expect(dailyLogs({day,actor:0})).toEqual([day.events[1],day.events[3]])
        expect(dailyLogs({day,actor:1})).toEqual([day.events[0]])
        expect(earnedCombo(day)).toBe(false)
        day.events.push({actor:1,kind:'catch'})
        expect(earnedCombo(day)).toBe(true)
        expect(dailyLogs({day,actor:0})).toEqual([day.events[1],day.events[3]])
    })

    it('shows an empty care history when only the partner acted',()=>{
        const day:DailyCare['day']={cookie:1,milk:false,special:[false,false],events:[{actor:1,kind:'cookie'}]}
        expect(dailyLogs({day,actor:0})).toEqual([])
        expect(dailyLogs({day,actor:1})).toEqual(day.events)
    })

    it('accepts a drop on the pet and rejects empty corners, a miss or a hidden pet',()=>{
        const box={left:120,top:420,width:140,height:140}
        expect(insidePet(box,190,490)).toBe(true)
        expect(insidePet(box,120,420)).toBe(false)
        expect(insidePet(box,190,602)).toBe(false)
        expect(insidePet({...box,width:0},120,490)).toBe(false)
    })
})
