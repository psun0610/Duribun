import { describe, expect, it, vi } from 'vitest'

import type { Api } from '../types/ui.types'
import type { Place } from '../../types'
import { dayInKorea, formatDay, sendChange, reviewStatus, unavailable } from './journal.utils'

const stub = (run:Api['run']):Api => ({
    run, upload: async () => unavailable(), search:async () => unavailable(), locate:async () => unavailable(),
    logout:async () => {},
})

describe('private journal', () => {
    it('renders a stored date without shifting it or filling a missing day', () => {
        expect(formatDay('2026-01-03')).toBe('2026년 1월 3일')
        expect(formatDay(null)).toBe('날짜 미상')
    })
    it('uses the Korean date at midnight, independent of browser time zone', () => {
        expect(dayInKorea(Date.parse('2026-12-21T14:59:59Z'))).toBe('2026-12-21')
        expect(dayInKorea(Date.parse('2026-12-21T15:00:00Z'))).toBe('2026-12-22')
    })
    it('describes all four perspectives without exposing a score', () => {
        const state = (myRated:boolean, partnerRated:boolean) =>
            reviewStatus({myRated,partnerRated} as Place)
        expect(state(false,false)).toBe('아직 안 썼어요')
        expect(state(false,true)).toBe('내 차례예요')
        expect(state(true,false)).toBe('상대 기다리는 중')
        expect(state(true,true)).toBe('둘 다 썼어요')
    })
    it('reads a committed write after a lost response without repeating it', async () => {
        const run = vi.fn<Api['run']>().mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce({ ok:true, result:{ok:true,id:'visit'} })
        const response = await sendChange(stub(run),'visit',{id:'visit'},'once')
        expect(response).toEqual({ok:true,id:'visit'})
        expect(run.mock.calls).toEqual([
            ['visit',{id:'visit',requestId:'once'}], ['receipt',{requestId:'once'}],
        ])
    })
    it('does not repeat an upload while the receipt check is unavailable', async () => {
        const api = stub(async () => unavailable())
        const upload = vi.fn(api.upload)
        const result = await sendChange({...api,upload},'upload',{id:'visit'},'once',undefined,true)
        expect(result.error).toBe('unknown')
        expect(upload).not.toHaveBeenCalled()
    })
    it('reuses the original request when no receipt exists', async () => {
        const run = vi.fn<Api['run']>().mockResolvedValue({ok:true})
        await sendChange(stub(run),'review',{rating:5},'once',undefined,true)
        expect(run.mock.calls).toEqual([
            ['receipt',{requestId:'once'}], ['review',{rating:5,requestId:'once'}],
        ])
    })
})
