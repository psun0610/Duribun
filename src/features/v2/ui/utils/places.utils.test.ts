import { describe, expect, it, vi } from 'vitest'

import type { Place } from '../../types'
import type { Api } from '../types/ui.types'
import { chooseDate, comparePickRegistration, drawPool, latestRecord, loadPlaces, matchesPick, visitDate } from './places.utils'

it('shows the year for older visits and keeps undated visits visible',() => {
    expect(visitDate('2025-12-31','2026-01-01')).toBe('2025년 12월 31일')
    expect(visitDate('2026-01-01','2026-01-01')).toBe('1월 1일')
    expect(visitDate(null,'2026-01-01')).toBe('날짜 미상')
})

const candidate = (id:number, bits:number):Place => ({
    id:String(id), name:'장소', mine:!!(bits & 1), partner:!!(bits & 2), kind:'candidate', version:1,
    category:'cafe', address:'', region:'', thumbnail:null, date:null, myRated:false, partnerRated:false,
})

it('includes shared picks in both personal filters and lists each candidate only once', () => {
    const places = [0,1,2,3].map(bits => candidate(bits,bits))
    const ids = (segment:Parameters<typeof matchesPick>[1]) =>
        places.filter(p => matchesPick(p,segment)).map(p => p.id)
    expect(ids('all')).toEqual(['1','2','3'])
    expect(ids('both')).toEqual(['3'])
    expect(ids('mine')).toEqual(['1','3'])
    expect(ids('partner')).toEqual(['2','3'])
})

const stub = (run:Api['run']):Api => ({
    run, upload: vi.fn(), search: vi.fn(), locate: vi.fn(), logout: vi.fn(),
})

describe('recent record on the home map',()=>{
    const point={...candidate(1,1),latitude:35.15,longitude:129.1,recordedAt:'2026-04-02T13:00:00+09:00'}
    const visited:Place={...point,id:'visit',kind:'visited',recordedAt:'2026-04-02T05:00:00Z'}
    it('compares actual registration and review instants across lists, ignoring list order',()=>{
        expect(latestRecord([visited],[point])).toBe(visited)
        const recent={...point,recordedAt:'2026-04-03T03:00:00Z'}
        expect(latestRecord([visited],[point,recent])).toBe(recent)
        expect(latestRecord([],[recent])).toBe(recent)
    })
    it('skips missing pins, legacy entries and unrelated dates',()=>{
        expect(latestRecord([{...visited,live:'missing'}],[{...point,latitude:null}])).toBeUndefined()
        expect(latestRecord([{...visited,kind:'legacy'}],[point])).toBe(point)
        expect(latestRecord([{...visited,recordedAt:undefined}],[point])).toBe(point)
        expect(latestRecord([],[])).toBeUndefined()
    })
})

describe('데이트 뽑기', () => {
    it('우선순위, 균등 구간, 직전 결과 제외와 단독 후보를 0~6곳 모든 조합에서 확인한다', () => {
        for (let n = 0; n <= 6; n++) {
            for (let code = 0; code < 4 ** n; code++) {
                const places = Array.from({length:n},(_,i) => candidate(i,(code >> (i*2)) & 3))
                const counts = places.map(p => Number(p.mine) + Number(p.partner))
                const expected = places.filter((_,i) => counts[i] === Math.max(1,...counts))
                const pool = drawPool(places)
                expect(pool).toEqual(expected)
                if (!expected.length) expect(chooseDate(pool)).toBeUndefined()
                for (const [i,p] of pool.entries()) {
                    expect(chooseDate(pool,undefined,() => (i+0.5)/pool.length)).toBe(p)
                    expect(chooseDate(pool,p.id,() => 0)).toBe(i === 0 && pool.length > 1 ? pool[1] : pool[0])
                }
            }
        }
    })
    it('첫 페이지와 무관하게 두 번째 페이지의 공동 픽을 뽑는다', async () => {
        const api = stub(vi.fn<Api['run']>()
            .mockResolvedValueOnce({ok:true,items:Array.from({length:20},(_,i)=> candidate(i,i%3)),hasMore:true,total:21})
            .mockResolvedValueOnce({ok:true,items:[candidate(20,3)],hasMore:false,total:21}))
        const list = await loadPlaces(api,'candidate')
        expect(api.run).toHaveBeenLastCalledWith('list',{kind:'candidate',filter:'all',offset:20})
        expect(drawPool(list.items ?? [])).toEqual([candidate(20,3)])
        expect(list.items?.some(p => !p.mine && !p.partner)).toBe(false)
        expect(drawPool([{...candidate(1,3),kind:'visited'},{...candidate(2,3),kind:'legacy'}])).toEqual([])
    })
    it('늦은 실패나 불안정한 페이지에서는 부분 목록으로 뽑지 않는다', async () => {
        for (const last of [{ok:false},{ok:true,items:[],hasMore:true},{ok:true,items:[candidate(0,1)]}]) {
            const api = stub(vi.fn<Api['run']>().mockResolvedValueOnce({ok:true,items:[candidate(0,1)],hasMore:true})
                .mockResolvedValueOnce(last))
            const result = await loadPlaces(api,'candidate')
            expect(result.ok).toBe(false)
            expect(result.items).toBeUndefined()
        }
    })
})

it('orders every pick filter by registration even after a heart changes the server order', () => {
    const newer = {...candidate(1,3), recordedAt:'2026-12-22T03:00:00Z'}
    const older = {...candidate(2,2), recordedAt:'2026-12-22T11:00:00+09:00'}
    const ids = (rows:Place[], segment:Parameters<typeof matchesPick>[1]) =>
        rows.filter(p => matchesPick(p,segment)).sort(comparePickRegistration).map(p => p.id)
    for (const segment of ['all','partner','mine','both'] as const) {
        expect(ids([newer,older],segment)).toEqual(['all','partner'].includes(segment) ? ['1','2'] : ['1'])
        expect(ids([{...older,mine:true},newer],segment)).toEqual(['1','2'])
    }
    expect(ids([candidate(4,3),{...candidate(3,1),recordedAt:'invalid'},
        {...older,recordedAt:newer.recordedAt},newer],'all')).toEqual(['1','2','3','4'])
})
