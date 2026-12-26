import { dayInKorea } from './journal.utils'

const text = (view: DataView, at: number, length = 4) =>
    String.fromCharCode(...Array.from({ length }, (_, i) => view.getUint8(at + i)))

const originalDate = (tiff: DataView) => {
    const order = text(tiff, 0, 2)
    const little = order === 'II'
    const short = (at: number) => tiff.getUint16(at, little)
    const long = (at: number) => tiff.getUint32(at, little)
    if ((!little && order !== 'MM') || short(2) !== 42) return

    const entry = (directory: number, tag: number, type: number, count: number) => {
        if (directory < 8) return
        const end = directory + 2 + short(directory) * 12
        if (end + 4 > tiff.byteLength) return
        for (let at = directory + 2; at < end; at += 12) {
            if (short(at) === tag && short(at + 2) === type && long(at + 4) === count)
                return long(at + 8)
        }
    }

    // Follow the Exif IFD pointer to DateTimeOriginal. Ignore edit and digitization times.
    const exif = entry(long(4), 0x8769, 4, 1)
    const offset = exif && entry(exif, 0x9003, 2, 20)
    if (!offset || offset < 8 || tiff.getUint8(offset + 19) !== 0) return
    const value = text(tiff, offset, 19)
    if (!/^\d{4}:\d{2}:\d{2} ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value)) return
    const day = value.slice(0, 10).replaceAll(':', '-')
    if (!day.startsWith('0000') && day <= dayInKorea() && Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().startsWith(day)) return day
}

// Offsets in each container must stay within its declared payload.
const part = (view: DataView, at: number, length = view.byteLength - at) => {
    if (length < 0 || at + length > view.byteLength) throw new RangeError()
    return new DataView(view.buffer, view.byteOffset + at, length)
}

function* boxes(view: DataView, at: number) {
    while (at < view.byteLength) {
        const size = view.getUint32(at)
        if (size < 8) throw new RangeError()
        yield [text(view, at + 4), part(view, at + 8, size - 8)] as const
        at += size
    }
}

// HEIF identifies the Exif item in iinf, then locates its bytes using iloc.
const heifLocation = (meta: DataView) => {
    let id: number | undefined
    let location: DataView | undefined
    for (const [kind, box] of boxes(meta, 4)) {
        if (kind === 'iloc') location = box
        if (kind !== 'iinf') continue
        for (const [name, item] of boxes(box, box.getUint8(0) === 0 ? 6 : 8)) {
            if (name !== 'infe') continue
            const version = item.getUint8(0)
            if (version !== 2 && version !== 3) continue
            if (text(item, version === 2 ? 8 : 10) !== 'Exif') continue
            if (id !== undefined) return
            id = version === 2 ? item.getUint16(4) : item.getUint32(4)
        }
    }
    if (id === undefined || !location) return
    const table = location
    const version = table.getUint8(0)
    if (version > 2) return
    const offsetSize = table.getUint8(4) >> 4
    const lengthSize = table.getUint8(4) & 15
    const baseSize = table.getUint8(5) >> 4
    const indexSize = version ? table.getUint8(5) & 15 : 0
    if ([offsetSize, lengthSize, baseSize, indexSize].some(size => ![0, 4, 8].includes(size))) return
    const idSize = version === 2 ? 4 : 2
    let cursor = 6
    const read = (size: number) => {
        let n = 0
        for (let i = 0; i < size; i++) n = n * 256 + table.getUint8(cursor++)
        if (!Number.isSafeInteger(n)) throw new RangeError()
        return n
    }
    for (let remaining = read(idSize); remaining > 0; remaining--) {
        const item = read(idSize)
        const method = version ? read(2) & 15 : 0
        const reference = read(2)
        const base = read(baseSize)
        const extents = read(2)
        if (item === id) {
            // Only one contiguous extent in this file. Never resolve an external reference.
            if (method || reference || extents !== 1) return
            cursor += indexSize
            return { start: base + read(offsetSize), size: read(lengthSize) }
        }
        cursor += extents * (indexSize + offsetSize + lengthSize)
    }
}

const metadataLimit = 512 * 1024
const chunkLimit = 2048

export async function readCaptureDate(source: Blob): Promise<string | undefined> {
    try {
        const read = async (at: number, length: number) => {
            if (at + length > source.size || length > metadataLimit) throw new RangeError()
            return new DataView(await source.slice(at, at + length).arrayBuffer())
        }
        const header = await read(0, 12)
        const jpeg = header.getUint16(0) === 0xffd8
        const png = text(header, 0, 8) === '\x89PNG\r\n\x1a\n'
        const webp = text(header, 0) === 'RIFF' && text(header, 8) === 'WEBP'
        const heif = text(header, 4) === 'ftyp'
        if (!jpeg && !png && !webp && !heif) return
        const end = webp ? 8 + header.getUint32(4, true) : source.size
        if (end > source.size) return
        let at = jpeg ? 2 : png ? 8 : webp ? 12 : 0
        for (let count = 0; count < chunkLimit && at < end; count++) {
            const chunk = await read(at, jpeg ? 4 : 8)
            if (jpeg) {
                const marker = chunk.getUint16(0)
                const size = chunk.getUint16(2)
                if (marker < 0xff00 || marker === 0xffda || marker === 0xffd9 || size < 2) return
                if (marker === 0xffe1 && size >= 8 && text(await read(at + 4, 6), 0, 6) === 'Exif\0\0')
                    return originalDate(await read(at + 10, size - 8))
                at += 2 + size
                continue
            }
            const kind = text(chunk, webp ? 0 : 4)
            const size = chunk.getUint32(webp ? 4 : 0, webp)
            const next = at + size + (png ? 12 : webp ? 8 + size % 2 : 0)
            if (next > end || (heif && size < 8) || (png && kind === 'IEND')) return
            if ((png && kind === 'eXIf') || (webp && kind === 'EXIF')) {
                const exif = await read(at + 8, size)
                return originalDate(text(exif, 0, 6) === 'Exif\0\0' ? part(exif, 6) : exif)
            }
            if (heif && kind === 'meta') {
                const location = heifLocation(await read(at + 8, size - 8))
                if (!location) return
                const item = await read(location.start, location.size)
                return originalDate(part(item, 4 + item.getUint32(0)))
            }
            at = next
        }
    } catch {
        // Missing, inaccessible or malformed metadata must not prevent photo uploads.
        return undefined
    }
}
