import { describe, expect, it } from 'vitest'

import { sameEntries, virtualEntries } from './virtualList.utils'

describe('virtual place lists', () => {
    const list = {
        count:200, columns:1, gap:0, heights:Array<number>(200).fill(100), top:7010, bottom:7850,
    }

    it('keeps a small window and the full scroll height, including a taller winner', () => {
        const middle = virtualEntries(list)
        expect(middle).toHaveLength(11)
        expect(middle[0]).toEqual({space:7000})
        expect(middle.at(-1)).toEqual({space:12100})
        const taller = virtualEntries({...list, heights:[300,...list.heights.slice(1)]})
        expect(taller[1]).toEqual({index:68})
        expect(taller.at(-1)).toEqual({space:12300})
        expect(sameEntries(middle, taller)).toBe(false)
        expect(sameEntries(middle, virtualEntries({...list, top:7090}))).toBe(true)
    })

    it('renders whole album rows, keeps the final partial row and counts gaps once', () => {
        const album = {...list, columns:3, gap:20, heights:Array<number>(67).fill(180)}
        expect(virtualEntries({...album, top:13050, bottom:15000})).toEqual([
            {space:12980}, {index:195}, {index:196}, {index:197}, {index:198}, {index:199},
        ])
        expect(virtualEntries({...album, top:115, bottom:240}).at(-1)).toEqual({space:12980})
    })

    it('keeps a detached focused row without rendering intervening buttons', () => {
        const pinned = virtualEntries({...list, focused:2})
        expect(pinned.slice(0,4)).toEqual([{space:200}, {index:2}, {space:6700}, {index:70}])
        expect(pinned).toHaveLength(13)
        expect(virtualEntries({...list, focused:199}).at(-1)).toEqual({index:199})
    })

    it('leaves a tab stop when the list is outside the viewport', () => {
        expect(virtualEntries({...list, top:-2000, bottom:-100})[0]).toEqual({index:0})
        expect(virtualEntries({...list, top:24000, bottom:25000}).at(-1)).toEqual({index:199})
    })
})
