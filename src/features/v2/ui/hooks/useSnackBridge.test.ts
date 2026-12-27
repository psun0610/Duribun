import { afterEach, describe, expect, it, vi } from 'vitest'

import { snackHandshake } from '@/lib/snackHandshake'
import { playSnackAd, useSnackBridge } from './useSnackBridge'

const origin = 'https://duribun.vercel.app'
const ticket = 'a1111111-aaaa-bbbb-cccc-dddddddddddd'
const hello = 'duribun-snack-v1:ready:' + ticket
let unsubscribe: () => void
vi.mock('react', () => ({
    useSyncExternalStore: (subscribe: (notify: () => void) => () => void, get: () => boolean) => {
        unsubscribe?.()
        unsubscribe = subscribe(() => {})
        return get()
    },
}))

const setup = () => {
    const assign = vi.fn()
    const page = Object.assign(new EventTarget(), {location: {origin, assign}, setTimeout, clearTimeout})
    const doc = Object.assign(new EventTarget(), {hidden: false})
    vi.stubGlobal('window', page)
    vi.stubGlobal('document', doc)
    new Function('window', 'top', 'location', snackHandshake)(page, page, page.location)
    const receive = (data: string, sender = origin, source: unknown = null) => {
        const port = {onmessage: vi.fn<(event: {data: string}) => void>(), close: vi.fn()}
        page.dispatchEvent(Object.assign(new Event('message'), {origin: sender, ports: [port], data, source}))
        return (value: string) => port.onmessage({data: value})
    }
    const result = (status: string, i=0) => {
        const url: string = assign.mock.calls[i][0]
        const id = url.split('#')[0].split('/').at(-1)
        return 'duribun-snack-v1:' + id + ':' + status
    }
    return {assign, page, doc, receive, result}
}

afterEach(() => {
    unsubscribe?.()
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

describe('Android snack ad bridge', () => {
    it('ignores missing, unrelated or foreign ports and binds the verified hello before hydration', () => {
        const {receive} = setup()
        receive(hello, 'https://example.com')
        receive(hello, origin, {})
        receive('other')
        expect(useSnackBridge()).toBe(false)
        unsubscribe()
        receive(hello)
        expect(useSnackBridge()).toBe(true)
    })
    it('handles a queued hello, duplicate taps, stale events and dismissal while hidden', async () => {
        const {assign, receive, result, doc} = setup()
        const send = receive('')
        expect(useSnackBridge()).toBe(false)
        send(hello)
        expect(useSnackBridge()).toBe(true)
        const signal = new AbortController().signal
        const watched = playSnackAd(signal)
        expect(await playSnackAd(signal)).toBe('unavailable')
        expect(assign).toHaveBeenCalledTimes(1)
        expect(assign).toHaveBeenCalledWith(expect.stringContaining('intent://reward/' + ticket + '/'))
        expect(assign).toHaveBeenCalledWith(expect.stringContaining('package=app.duribun.preview;end'))
        send('duribun-snack-v1:other:error')
        doc.hidden = true
        doc.dispatchEvent(new Event('visibilitychange'))
        send(result('earned'))
        const done = vi.fn()
        void watched.then(done)
        await Promise.resolve()
        expect(done).not.toHaveBeenCalled()
        doc.hidden = false
        doc.dispatchEvent(new Event('visibilitychange'))
        send(result('earned'))
        expect(await watched).toBe('earned')
        expect(done).toHaveBeenCalledTimes(1)
    })
    it('invalidates aborted or previous pages and supports cancellation and retry', async () => {
        const {receive, result, page} = setup()
        const old = receive(hello)
        useSnackBridge()
        const ctrl = new AbortController()
        const first = playSnackAd(ctrl.signal)
        ctrl.abort()
        expect(await first).toBe('cancelled')
        const retry = () => playSnackAd(new AbortController().signal)
        const second = retry()
        const send = receive(hello)
        expect(await second).toBe('cancelled')
        for (const [index, status] of ['cancelled','unavailable','error'].entries()) {
            const next = retry()
            old(result('earned', index + 2))
            send(result('earned', 0))
            send(result(status, index + 2))
            expect(await next).toBe(status)
        }
        const last = retry()
        page.dispatchEvent(new Event('pagehide'))
        expect(await last).toBe('cancelled')
    })
    it('does not assume success when a launcher refuses the intent', async () => {
        vi.useFakeTimers()
        const {receive} = setup()
        receive(hello)
        useSnackBridge()
        const pending = playSnackAd(new AbortController().signal)
        vi.advanceTimersByTime(15000)
        expect(await pending).toBe('unavailable')
    })
})
