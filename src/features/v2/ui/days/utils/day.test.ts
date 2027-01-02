import { describe, expect, it } from 'vitest'
import { venueScores } from '../../utils/venueScores'
import type { Place } from '../../../types'
import { dayLabel, dayPlaces, dayTitle, dayScene, daysFrom, galleryPhotos, sortFootprints, editNote, inTimeOrder, photosFor, regionLabel, stepPosition, uniquePlaces } from './day.utils'

const first: Place = {
    id:'A',venueId:'V1',name:'첫 방문',address:'서울 마포구 합정동',region:'서울 마포구',category:'cafe',
    kind:'visited',date:'2024-02-29',visitTime:'15:05',version:2,thumbnail:'a.webp',
    myRated:false,partnerRated:false,mine:false,partner:false,photos:[{path:'a.webp',id:'a',mine:true}],
}
const next: Place = {
    ...first,id:'B',venueId:'V2',visitTime:'12:30',name:'가게',thumbnail:'b.webp',
    photos:[{path:'b.webp',id:'b',mine:false},{path:'c.webp',id:'c',mine:true}],
}
const unknown:Place = {...first,id:'C',venueId:'V3',visitTime:null,photos:[],thumbnail:null}

describe('날짜 카드 가제',()=>{
    const waiting={...first,name:'카카오맵 장소',live:'loading' as const}
    it('위치 조회 없이 확인된 이름만 사용한다',()=>{
        expect(dayPlaces([next,first,next])).toBe('가게, 첫 방문')
        expect(dayPlaces([waiting,next])).toBe('이름 없는 장소, 가게')
        expect(dayPlaces([{...waiting,userPlaceName:'직접 쓴 이름'}])).toBe('직접 쓴 이름')
        expect(dayPlaces([{...first,live:'loading'}])).toBe('첫 방문')
    })
    it('미확인 장소도 가제를 보여주고 입력된 제목을 우선한다',()=>{
        const [day]=daysFrom([waiting],{})
        expect(dayTitle({...day,date:'2026-07-31'})).toBe('7월 31일 데이트')
        expect(dayTitle({...day,date:''})).toBe('함께한 데이트')
        expect(dayTitle(day)).toBe('2월 29일 데이트')
        expect(dayTitle({...day,note:{date:day.date,title:'우리의 첫날',line:'',cover:null,order:[],revision:1}})).toBe('우리의 첫날')
        expect(dayTitle(daysFrom([{...waiting,address:'',region:'',live:'missing'}],{})[0])).toBe('2월 29일 데이트')
    })
})

describe('galleryPhotos',()=>{
    it('갤러리는 방문별 최고·최저점 대신 표시한 누적 평균으로 정렬하고 대표 사진을 유지한다',()=>{
        const rated={myRated:true,partnerRated:true}
        const visits=[
            {...first,...rated,average:5},
            {...first,...rated,id:'D',date:'2025-01-01',average:1,photos:[{id:'d',path:'d.webp',mine:true}]},
            {...next,...rated,average:4},
            {...first,id:'E',venueId:'V3',date:'2026-01-01',photos:[{id:'e',path:'e.webp',mine:true}]},
        ]
        const scores=venueScores(visits)
        const order=(sort:'별점 높은 순'|'별점 낮은 순')=>
            galleryPhotos(sortFootprints(visits,'갤러리',sort,scores)).map(p=>p.id)
        expect(order('별점 높은 순')).toEqual(['b','d','e'])
        expect(order('별점 낮은 순')).toEqual(['d','b','e'])
        expect(galleryPhotos(sortFootprints(visits.slice(0,1),'갤러리','별점 높은 순',scores))[0].id).toBe('a')
    })
    const revisit = {...next,venueId:first.venueId,thumbnail:'c.webp',
        photos:next.photos?.map(photo=>({...photo,cover:photo.id==='c'}))}
    it('keeps venue order and opens the visit owning the first visible designated cover',()=>{
        const branch={...first,id:'branch',venueId:'other',photos:[{id:'z',path:'z',mine:true}]}
        const rows=galleryPhotos([first,branch,revisit])
        expect(rows.map(row=>[row.id,row.visit.id])).toEqual([['c','B'],['z','branch']])
        expect(rows[0].visit.photos).toHaveLength(2)
        expect(photosFor([first,revisit])).toHaveLength(3)
        expect(galleryPhotos([revisit,{...first,photos:first.photos?.map(p=>({...p,cover:true}))}])[0].id).toBe('c')
    })
    it('keeps every venue in list order without requesting hidden thumbnails',()=>{
        const empty={...unknown,thumbnail:'hidden'}
        const visits=[empty,first,{...empty,id:'later'},next]
        const items=galleryPhotos(visits)
        expect(items.map(item=>item.visit.id)).toEqual(uniquePlaces(visits).map(place=>place.id))
        expect(items.map(item=>item.path)).toEqual([null,'a.webp','b.webp'])
        expect(items[0].visit).toBe(empty)
    })
    it('replaces the default with the visible cover from a revisit and opens that visit',()=>{
        const empty={...first,photos:undefined}
        expect(galleryPhotos([empty,unknown]).map(item=>item.path)).toEqual([null,null])
        const items=galleryPhotos([empty,unknown,revisit])
        expect(items.map(item=>[item.visit.id,item.path])).toEqual([['B','c.webp'],['C',null]])
    })
    it('matches detail order without a cover, never promoting a hidden thumbnail',()=>{
        expect(galleryPhotos([{...next,thumbnail:'c.webp'}])[0].id).toBe('c')
        expect(galleryPhotos([{...next,thumbnail:'hidden'}])[0].id).toBe('b')
        expect(galleryPhotos([{...unknown,thumbnail:'hidden'},{...first,photos:undefined}]).map(item=>item.path)).toEqual([null,null])
    })
    it('uses only current scope and groups fallback venue identifiers after filtering',()=>{
        const visible=[first,revisit].filter(p=>p.id!=='B')
        expect(galleryPhotos(visible).map(row=>row.id)).toEqual(['a'])
        const provider={...first,venueId:undefined,providerId:'same',photos:[]}
        expect(galleryPhotos([provider,next,{...provider,id:'P',photos:first.photos}]).map(row=>row.id)).toEqual(['a','b'])
        expect(galleryPhotos([first,next].map(p=>({...p,venueId:undefined,providerId:undefined})))).toHaveLength(2)
    })
})

describe('하루의 방문 기록',()=>{
    it('날짜 정렬을 바꿔도 날짜 미상은 마지막에 두고 하루 안의 순서는 유지한다',()=>{
        const visits=[first,{...unknown,date:null},next,{...next,id:'D',date:'2025-01-01'}]
        expect(daysFrom(visits,{}).map(day=>day.date)).toEqual(['2025-01-01','2024-02-29',''])
        const oldest=daysFrom(visits,{},'오래된 순')
        expect(oldest.map(day=>day.date)).toEqual(['2024-02-29','2025-01-01',''])
        expect(oldest[0].items.map(item=>item.id)).toEqual(['B','A'])
    })
    it('사진이 없는 날은 등록 시각이 아닌 하루의 방문 순서로 장면을 고른다',()=>{
        const cafe = {...first,photos:[],thumbnail:null}
        const meal = {...next,photos:[],thumbnail:null,category:'restaurant' as const}
        expect(dayScene(inTimeOrder([cafe,meal]))).toBe('meal')
        expect(dayScene(inTimeOrder([cafe,meal],['A','B']))).toBe('cafe')
        expect(dayScene([{...unknown,category:'activity'}])).toBe('play')
    })
    it('장소 조회 중에는 대기하고 미분류만 남으면 공원에서 두리를 보여 준다',()=>{
        const pending = {...unknown,category:'pending' as const,live:'loading' as const}
        expect(dayScene([pending,unknown])).toBe('loading')
        expect(dayScene([pending],false)).toBe('park')
        expect(dayScene([pending,unknown],false)).toBe('cafe')
        expect(dayScene([unknown,pending])).toBe('cafe')
        expect(dayScene([{...pending,live:'missing'},unknown])).toBe('cafe')
        expect(dayScene([{...pending,live:'missing'}])).toBe('park')
        expect(dayScene([{...pending,category:'cafe',userPlaceName:'직접 기록'}])).toBe('cafe')
    })
    it('방문일별로 모으고 같은 지점 방문은 장소별에서만 한 번 표시한다',()=>{
        const second={...first,id:'D',date:'2024-03-02',photos:[]}
        const records=[second,first,next,{...unknown,date:null},{...unknown,kind:'candidate' as const,id:'wish'}]
        const days=daysFrom(records,{})
        expect(days.map(d=>d.date)).toEqual(['2024-03-02','2024-02-29',''])
        expect(days[1].size).toBe(2)
        expect(uniquePlaces(days.flatMap(d=>d.items)).map(p=>p.id)).toEqual(['D','B','C'])
        expect(dayLabel(days[1].date)).toBe('2024년 2월 29일 목요일')
        expect(dayLabel('2024-02-29','2024-12-31')).toBe('2월 29일 목요일')
        expect(dayLabel('2024-02-29','2025-01-01')).toBe('2024년 2월 29일 목요일')
        expect(dayLabel('','2025-01-01')).toBe('날짜 미상')
        expect(dayLabel('')).toBe('날짜 미상')
    })
    it('직접 정한 순서, 시각 없는 기록, 보이지 않는 과거 표지의 대체를 분리한다',()=>{
        const visits=[unknown,first,next]
        expect(inTimeOrder(visits).map(p=>p.id)).toEqual(['B','A','C'])
        expect(inTimeOrder(visits,['C','X','A','B']).map(p=>p.id)).toEqual(['A','B','C'])
        expect(photosFor(visits,'c').map(p=>p.id)).toEqual(['c','a','b'])
        expect(photosFor(visits,'hidden').map(p=>p.id)).toEqual(['a','b','c'])
        expect(regionLabel([{...first,userRegionCode:'서울'}])).toBe('서울')
        expect(regionLabel([first])).toBe('합정동')
    })
    it('다시 저장할 때 방문 시각과 순서만 갱신하고 메모·주소·카카오 응답은 복제하지 않는다',()=>{
        const day=daysFrom([first,next,unknown],{})[0]
        const changed=stepPosition(day.items,1,-1)
        const save=editNote(day,'날','한 줄',undefined,true,changed)
        expect(save.order).toEqual(['A','B','C'])
        expect(save.visits[0]).toEqual({id:'A',version:2,time:'15:05'})
        expect(save.visits.at(-1)?.time).toBeNull()
        expect(JSON.stringify(save)).not.toContain('마포구')
        expect(day.items[0].id).toBe('B')
        expect(editNote(day,'','',null,false,changed).order).toEqual([])
    })
})
