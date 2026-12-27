import { expect, it } from 'vitest'

import type { Place } from '../../types'
import { podium } from './podium.utils'

const visits = (...ratings:number[]):Place[] => ratings.map((average,i) => ({
    id:String(i), kind:'visited', category:'cafe', version:1, myRated:true, partnerRated:true, average,
    name:'카페', address:'', region:'', thumbnail:null, date:null, mine:true, partner:true,
}))

it('keeps individual cards for ties that fit, skipping the next rank',() => {
    const rows = podium(visits(4,5,5,3),'cafe')
    expect(rows.map(r => [r.rank,r.tied,r.extra])).toEqual([[1,true,0],[1,true,0],[3,false,0]])
})
it('groups overflow at the third rank without dropping places',() => {
    const rows = podium(visits(5,4.5,4,4,4,3),'cafe')
    expect(rows.map(r => [r.rank,r.extra])).toEqual([[1,0],[2,0],[3,2]])
    expect(podium(visits(5,5,5,5),'cafe')[0].extra).toBe(3)
})
it('has no placeholder scores and never includes unshared visits',() => {
    const places = visits(5,4)
    places[0].partnerRated = false
    expect(podium(places,'cafe').map(r => r.score)).toEqual([4])
    expect(podium(places,'activity')).toEqual([])
})
