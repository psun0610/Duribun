import type { Json } from '@/types/database'

const uuid = (value: unknown): value is string =>
    typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value)

export const isBookData = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value)
const within = (n: unknown, lo: number, hi: number): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi

export function validLines(lines: unknown, letter: boolean) {
    if (!Array.isArray(lines) || lines.length > 1024 || (letter && !lines.length)) return false
    let count = 0
    return lines.every(line => {
        if (!letter && (!isBookData(line) || !Number.isInteger(line.pen) ||
            !within(line.pen, -1, 5) || Object.keys(line).length !== 2)) return false
        const points = letter ? line : line.pts
        return Array.isArray(points) && points.length > 0 &&
            points.every(point => ++count <= 24000 && Array.isArray(point) && point.length === 3 &&
                within(point[0], 0, letter ? 400 : 600) && within(point[1], 0, letter ? 240 : 300) &&
                within(point[2], 0, letter ? 86400000 : 2))
    })
}

// Reconstruct only the expected fields. Authority, object paths and ownership are server-only.
export function pairInput(op: string, input: unknown): Json | null {
    if (!isBookData(input)) return null
    const {id,base,entry,photo} = input
    if (!uuid(id)) return null
    if (op === 'open') return {id}
    if (op === 'diary') {
        if (!isBookData(entry)) return null
        const {body,sky,lines} = entry
        if (typeof body !== 'string' || body.length > 1000 || body.includes('\0') ||
            !Number.isInteger(sky) || !within(sky,-1,3) || !validLines(lines,false) ||
            (!body.trim() && !(Array.isArray(lines) && lines.some(l => l.pen >= 0)))) return null
        return {id,entry:{body,sky,lines:lines as Json}}
    }
    if (base !== null && !uuid(base)) return null
    if (op === 'letter') return validLines(entry,true) ? {id,base,entry:entry as Json} : null
    if (op !== 'frame' && op !== 'print') return null
    if (op === 'frame' && photo === null) return {id,base,photo:null,entry:{}}
    if (op === 'frame' && !uuid(photo)) return null
    if (!isBookData(entry)) return null
    const {frame,scale,x,y,ratio} = entry
    if (!Number.isInteger(frame) || !within(frame,0,7) || !within(scale,1,3) || !within(ratio,.01,100) ||
        !within(x,-150,150) || !within(y,-150,150) ||
        2*Math.abs(x) > Math.max(1,ratio)*scale-.99999 ||
        2*Math.abs(y) > Math.max(1,1/ratio)*scale-.99999) return null
    return {id,base,photo:op==='frame'?String(photo):id,entry:{frame,scale,x,y,ratio}}
}
