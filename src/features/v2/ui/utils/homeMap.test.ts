import { describe,expect,it } from 'vitest'
import type { Place } from '../../types'
import { homeArea } from './homeMap'
import { frame } from './map.utils'

const today='2026-05-31'
const visit=(id:string,day:number,longitude=128.6,region='대구'):Place=>({
    id, venueId:id, date:'2026-05-'+String(day).padStart(2,'0'), userRegionCode:region,
    longitude,latitude:35.86, name:id, address:'', region, kind:'visited', version:1, thumbnail:null,
    myRated:false, partnerRated:false, mine:false, partner:false, category:'cafe',
})

describe('home neighborhood',()=>{
    it('counts unique days per province, excludes future visits and clamps the three-month cutoff',()=>{
        const trip=Array.from({length:12},(_,i)=>visit('trip'+i,31,129,'부산'))
        const rows=[...trip,visit('a',25),{...visit('b',20),date:'2026-02-28'}, {...visit('future',1,129,'부산'),date:'2026-06-01'}]
        expect(homeArea(rows,today).target?.id).toBe('a')
        expect(homeArea(rows.map(p=>p.id==='b'?{...p,date:'2026-02-27'}:p),today).target?.id).toBe('trip0')
        expect(homeArea(rows.filter(p=>p.id!=='future'),'2027-02-01').target?.id).toBe('a')
    })

    it('uses just the latest five distinct venues, counts revisit days once and centers the winning group',()=>{
        const rows=[visit('solo',31,129),visit('a',30),visit('b',30,128.602),visit('c',29,128.7),
            visit('d',29,128.704),{...visit('again',20,128.7),venueId:'c'},visit('sixth',18,128.6)]
        const result=homeArea(rows,today)
        expect(result.target?.id).toBe('c')
        expect(result.center?.[0]).toBeCloseTo(128.702)
        expect(homeArea(rows.slice(0,5),today).target?.id).toBe('a')
        expect(homeArea(rows.slice(0,2),today).target?.id).toBe('solo')
        const camera=frame({mode:'home',pins:[],region:'',homeCenter:result.center,focus:result.target},390,210)
        expect(camera).toEqual({center:result.center,zoom:13.25})
    })

    it('respects 1 km, visit time and missing dates',()=>{
        const a={...visit('a',25),visitTime:'09:00'}
        const b={...visit('b',25,128.61),visitTime:'18:00'}
        expect(homeArea([a,b],today).center).toBeDefined()
        expect(homeArea([a,{...b,longitude:128.612}],today)).toMatchObject({target:{id:'b'}})
        expect(homeArea([a,{...b,longitude:128.612}],today).center).toBeUndefined()
        expect(homeArea([{...a,date:null},{...b,kind:'candidate'}],today)).toMatchObject({sampled:false,ids:[]})
    })

    it('never refills the five slots on partial results, failures, duplicate visits or a rerender',()=>{
        const rows=Array.from({length:200},(_,i)=>({...visit(String(i),30),live:'loading' as Place['live']}))
        rows[1].venueId=rows[0].venueId
        expect(homeArea(rows,today).ids).toEqual(['0','2','3','4','5'])
        rows[0].live='missing'
        rows[2].live='found'
        expect(homeArea(rows,today).ids).toEqual(['3','4','5'])
        for (const id of [3,4,5]) rows[id].live='missing'
        expect(homeArea(rows,today)).toMatchObject({ids:[],target:{id:'2'}})
    })
})
