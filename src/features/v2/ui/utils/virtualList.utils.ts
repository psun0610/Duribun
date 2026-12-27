import type { PlaceEntry, VirtualEntry, VirtualLayout } from '../types/virtualList.types'

export const placeKey = (entry: PlaceEntry) => 'place' in entry ? entry.place.id : entry.id

// Grid rows are indivisible. A spacer replaces a run of rows, including only
// their internal gaps. The grid itself supplies the other gaps.
export const virtualEntries = ({count, columns, heights, gap, top, bottom, focused}: VirtualLayout) => {
    const entries: VirtualEntry[] = []
    let offset = 0
    let space = 0
    heights.forEach((height, row) => {
        const start = row * columns
        const end = Math.min(start + columns, count)
        const keepFocus = focused !== undefined && focused >= start && focused < end
        // Keep a tab stop even when the entire list is just beyond the viewport.
        const boundary = (row === 0 && bottom < 0) || (end === count && offset + height < top)
        if (keepFocus || boundary || (offset + height >= top && offset <= bottom)) {
            if (space) entries.push({space:space - gap})
            space = 0
            for (let index = start; index < end; index++) entries.push({index})
        } else {
            space += height + gap
        }
        offset += height + gap
    })
    if (space) entries.push({space:space - gap})
    return entries
}

export const sameEntries = (left: VirtualEntry[], right: VirtualEntry[]) =>
    left.length === right.length && left.every((entry, i) => {
        const other = right[i]
        return 'index' in entry ? 'index' in other && entry.index === other.index
            : 'space' in other && entry.space === other.space
    })
