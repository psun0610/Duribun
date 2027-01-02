import { footprintReviews } from './footprintReviews'
import { expect, it } from 'vitest'
import type { Place } from '../../types'
import { meanScore, venueScores, venueSummary } from './venueScores'
import { rankPlaces } from './ranking.utils'
import { sortVisits, orderNames } from './footprintSort'
import { uniquePlaces } from '../days/utils/day.utils'

const make=(id:string,average:number,date:string,more:Partial<Place>={}):Place=>({
    id,venueId:'same',name:'식당',date,average,kind:'visited',category:'restaurant',
    myRated:true,partnerRated:true,mine:false,partner:false,version:1,thumbnail:null,
    address:'',region:'',...more
})
const visits=[
    make('jan',4.5,'2026-01-01',{myRating:5,partnerRating:4}),
    make('feb',4,'2026-02-01',{myRating:4,partnerRating:4}),
    make('mar',2.5,'2026-03-01',{myRating:2,partnerRating:3}),
    make('unpublished',5,'2026-03-02',{partnerRated:false,myRating:5}),
    make('other',4,'2026-03-03',{venueId:'other'}),
]
it('only joint visits count, regardless of sort, filtered rows or the selected visit',()=>{
    const scores=venueScores(visits)
    expect(scores.get('same')).toBe(3.7)
    for (const order of orderNames) {
        const rows=uniquePlaces(sortVisits(visits,order,scores))
        expect(rows).toHaveLength(2)
        if(order==='별점 높은 순') expect(rows[0].id).toBe('other')
        if(order==='별점 낮은 순') expect(rows[1].id).toBe('other')
    }
    const history=visits.slice(0,4).map(p=>({id:p.id,date:p.date,average:p.partnerRated?p.average:null}))
    for(const p of visits.slice(0,4)){
        expect(venueSummary(p,visits)?.average).toEqual({score:3.7,count:3})
        expect(venueSummary({...p,visits:history})?.average).toEqual({score:3.7,count:3})
    }
    expect(visits[2].average).toBe(2.5)
    expect(venueScores([visits[3]]).size).toBe(0)
    expect(meanScore([4.1,4.2])).toEqual({score:4.2,count:2})
})
it('aggregates by period and reviewer, without using private scores',()=>{
    const rows=visits.slice(0,4)
    expect(rankPlaces(rows,'restaurant').map(r=>r.score)).toEqual([3.7])
    expect(rankPlaces(rows,'restaurant','month','average','2026-03-18')[0].score).toBe(2.5)
    expect(rankPlaces(rows,'restaurant','all','mine')[0].score).toBe(3.7)
    expect(rankPlaces(rows,'restaurant','all','partner')[0].score).toBe(3.7)
    expect(rankPlaces(rows.slice(0,2),'restaurant','all','partner')[0].score).toBe(4)
    expect(rankPlaces(rows.slice(0,2),'restaurant','all','mine')[0].score).toBe(4.5)
})


it('keeps both snippets on the latest visit even if an older review was written later',()=>{
    const records=[
        make('a',4,'2026-01-01',{myRating:5,preview:'늦게 작성',myReviewAt:'2026-03-05',partnerRating:3,partnerPreview:'예전 후기',partnerReviewAt:'2026-01-01'}),
        make('b',3,'2026-02-01',{myRating:2,preview:'예전 후기',myReviewAt:'2026-02-01',partnerRating:4,partnerPreview:'새 후기',partnerReviewAt:'2026-02-03'}),
        make('c',0,'2026-04-01',{optionalRevisit:true,myRated:false,partnerRated:false}),
    ]
    for(const list of [records,[...records].reverse()]){
        expect(footprintReviews(list).get('same')).toMatchObject({
            date:'2026-04-01',mine:undefined,partner:undefined,locked:false,
        })
        expect(footprintReviews(list.filter(p=>p.id!=='c')).get('same')).toMatchObject({
            date:'2026-02-01',mine:{rating:2,comment:'예전 후기'},partner:{rating:4,comment:'새 후기'},
        })
        expect(venueScores(list).get('same')).toBe(3.5)
    }
})
it('never exposes a locked first review or borrows text from an older rating',()=>{
    const first=make('a',0,'2026-01-01',{myRated:false,partnerRating:1,partnerPreview:'비공개'})
    expect(footprintReviews([first]).get('same')?.partner).toBeUndefined()
    const shared=make('b',0,'2026-02-01',{optionalRevisit:true,myRated:false,partnerRating:4,partnerPreview:'공개'})
    const ratingOnly=make('c',0,'2026-03-01',{optionalRevisit:true,myRated:false,partnerRating:5,partnerPreview:''})
    expect(footprintReviews([first,shared,ratingOnly]).get('same')?.partner).toMatchObject({rating:5,comment:''})
    expect(venueScores([first,shared,ratingOnly]).size).toBe(0)
})
