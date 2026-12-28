import {afterEach,expect,it,vi} from 'vitest'
import {recordUsage} from './usage'

afterEach(()=>{
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
})

it('keeps usage instrumentation opt-in and reports only counters and payload sizes',()=>{
    const log=vi.spyOn(console,'info').mockImplementation(()=>{})
    vi.stubEnv('DURIBUN_USAGE_METRICS',undefined)
    recordUsage('photo',100)
    expect(log).not.toHaveBeenCalled()
    vi.stubEnv('DURIBUN_USAGE_METRICS','1')
    recordUsage('keyword')
    recordUsage('storage',300)
    recordUsage('thumbnail',120)
    expect(log.mock.calls).toEqual([
        ['journal-usage-v1 {"kind":"keyword","bytes":0}'],
        ['journal-usage-v1 {"kind":"storage","bytes":300}'],
        ['journal-usage-v1 {"kind":"thumbnail","bytes":120}'],
    ])
})
