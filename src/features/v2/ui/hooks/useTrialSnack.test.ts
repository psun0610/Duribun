import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { playSnackAd } from './useSnackBridge'
import { requestTrialSnack, trialScope } from './useTrialSnack'

vi.mock('./useSnackBridge',()=>({playSnackAd:vi.fn()}))

const date=20700
const key=trialScope('me','couple')
const storage=new Map<string,string>()
const play=vi.mocked(playSnackAd)
const attempts=(scope=key,day=date,signal=new AbortController().signal)=>
    requestTrialSnack(scope,day,Date.now()+1000,signal)

describe('Android test snack in the actual room',()=>{
    beforeEach(()=>{
        storage.clear()
        vi.stubGlobal('localStorage',{
            getItem:(name:string)=>storage.get(name) ?? null,
            setItem:(name:string,value:string)=>storage.set(name,value),
        })
        play.mockReset().mockResolvedValue('earned')
    })
    afterEach(()=>{
        vi.unstubAllGlobals()
        vi.useRealTimers()
    })

    it('guards the reward by self, couple and Korean day without a server write',async()=>{
        expect(await attempts()).toBe('earned')
        expect(await attempts()).toBe('already')
        expect(await attempts(trialScope('partner','couple'))).toBe('earned')
        expect(await attempts(trialScope('me','new-couple'))).toBe('earned')
        expect(await attempts(key,date+1)).toBe('earned')
        expect(await attempts(key,date)).toBe('already')
        expect(storage.get(key)).toBe(String(date+1))
        expect(play).toHaveBeenCalledTimes(4)
    })
    it.each(['error','unavailable','cancelled'] as const)('keeps the turn after %s',async status=>{
        play.mockResolvedValueOnce(status)
        expect(await attempts()).toBe(status)
        expect(await attempts()).toBe('earned')
    })
    it('does not award twice when a second result arrives for the same profile',async()=>{
        let finish!: () => void
        const slow=new Promise<'earned'>(resolve=>{finish=()=>resolve('earned')})
        play.mockReturnValueOnce(slow)
        const first=attempts()
        expect(await attempts()).toBe('earned')
        finish()
        expect(await first).toBe('already')
    })
    it('discards late completion after leaving the room or switching accounts',async()=>{
        const controller=new AbortController()
        const attempt=attempts(key,date,controller.signal)
        controller.abort()
        expect(await attempt).toBe('cancelled')
        expect(await attempts()).toBe('earned')
    })
    it('discards a delayed result after midnight',async()=>{
        vi.useFakeTimers()
        const attempt=attempts()
        vi.advanceTimersByTime(1001)
        expect(await attempt).toBe('expired')
        expect(storage.get(key)).not.toBe(String(date))
    })
    it('does not request an ad if local storage cannot be written',async()=>{
        vi.stubGlobal('localStorage',{getItem:()=>null,setItem:()=>{throw new Error('quota')}})
        expect(await attempts()).toBe('storage')
        expect(play).not.toHaveBeenCalled()
    })
})
