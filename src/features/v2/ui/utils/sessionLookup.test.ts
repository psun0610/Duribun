import { afterEach, expect, it, vi } from 'vitest'
import { sessionLookup } from './sessionLookup'

afterEach(() => vi.useRealTimers())

it('reuses only visible location fields, preserving fresh review visibility and discarding on hide',async()=>{
    const request = vi.fn()
    const lookup = sessionLookup(request)
    const original = {id:'id',name:'가게',live:'found',latitude:37,longitude:127,myRating:4}
    request.mockResolvedValueOnce({ok:true,items:[original]})
    await lookup.run('list')
    request.mockResolvedValueOnce({ok:true,place:{id:'id',myRating:5}})
    const next = await lookup.run('detail',{id:'id'})
    expect(request).toHaveBeenLastCalledWith('detail',{id:'id'},['id'])
    expect(next.place).toMatchObject({...original,myRating:5})
    lookup.clear()
    request.mockResolvedValueOnce({ok:true,place:{id:'id'}})
    expect((await lookup.run('detail')).place).not.toHaveProperty('latitude')
    expect(request).toHaveBeenLastCalledWith('detail',undefined,[])
})

it('never reuses a response after locking, changing couples, or waiting beyond the display window',async()=>{
    vi.useFakeTimers()
    const request = vi.fn()
    const lookup = sessionLookup(request)
    for (const coupleId of ['a','b',null]) {
        request.mockResolvedValueOnce({ok:true,status:coupleId?'active':'locked',coupleId})
        await lookup.run('state')
        request.mockResolvedValueOnce({ok:true,items:[{id:'id',live:'found'}]})
        await lookup.run('list')
        expect(request).toHaveBeenLastCalledWith('list',undefined,[])
    }
    vi.advanceTimersByTime(181000)
    request.mockResolvedValueOnce({ok:true,items:[]})
    await lookup.run('list')
    expect(request).toHaveBeenLastCalledWith('list',undefined,[])
})

it('does not replace a newly shared rubric with the earlier live suggestion',async()=>{
    const request=vi.fn()
    const lookup=sessionLookup(request)
    request.mockResolvedValueOnce({ok:true,items:[{id:'id',live:'found',autoCategory:true,category:'cafe'}]})
    await lookup.run('list')
    request.mockResolvedValueOnce({ok:true,place:{id:'id',autoCategory:true,category:'pending'}})
    expect((await lookup.run('detail')).place?.category).toBe('cafe')
    request.mockResolvedValueOnce({ok:true,place:{id:'id',category:'activity'}})
    expect((await lookup.run('detail')).place?.category).toBe('activity')
})
