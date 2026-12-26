import { afterEach, expect, it, vi } from 'vitest'

import { readCaptureDate } from './photoDate.utils'

afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
})

// Synthetic TIFF directories only. The edit date in IFD0 deliberately predates the capture.
const tiff = (date = '2024:02:29 23:59:59', little = true, tag = 0x9003) => {
    const bytes = Buffer.alloc(96)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
    const short = (at: number, n: number) => view.setUint16(at, n, little)
    const long = (at: number, n: number) => view.setUint32(at, n, little)
    const entry = (at: number, id: number, type: number, count: number, value: number) => {
        short(at, id)
        short(at + 2, type)
        long(at + 4, count)
        long(at + 8, value)
    }
    bytes.write(little ? 'II' : 'MM')
    short(2, 42)
    long(4, 8)
    short(8, 2)
    entry(10, 0x0132, 2, 20, 56)
    entry(22, 0x8769, 4, 1, 38)
    short(38, 1)
    entry(40, tag, 2, 20, 76)
    bytes.write('2001:01:01 01:01:01', 56)
    bytes.write(date, 76)
    return bytes
}

const word = (n: number, little = false) => {
    const bytes = Buffer.alloc(4)
    if (little) bytes.writeUInt32LE(n)
    else bytes.writeUInt32BE(n)
    return bytes
}

const jpeg = (bytes = tiff()) => new Blob([
    Buffer.from('ffd8ffe00004abcdffe1000878797a000000ffe1', 'hex'),
    word(bytes.length + 8).subarray(2), 'Exif\0\0', bytes, Buffer.from('ffd9', 'hex'),
])

it('follows the Exif directory in either byte order past non-Exif JPEG segments', async () => {
    expect(await readCaptureDate(jpeg())).toBe('2024-02-29')
    expect(await readCaptureDate(jpeg(tiff(undefined, false)))).toBe('2024-02-29')
})

it('preserves the camera calendar day and uses the Korean midnight boundary', async () => {
    vi.useFakeTimers()
    const photo = jpeg(tiff('2024:03:01 00:01:00'))
    vi.setSystemTime(new Date('2024-02-29T14:59:59Z'))
    expect(await readCaptureDate(photo)).toBeUndefined()
    vi.setSystemTime(new Date('2024-02-29T15:00:00Z'))
    expect(await readCaptureDate(photo)).toBe('2024-03-01')
})

it.each(['0000:01:01 12:00:00', '2023:02:29 12:00:00', '2024:02:30 01:00:00',
    '2024:01:01 24:00:00', '9999:01:01 12:00:00', '2024-01-01 12:00:00'])(
    'ignores invalid or future timestamps such as %s', async date => {
        expect(await readCaptureDate(jpeg(tiff(date)))).toBeUndefined()
    })

it('never substitutes modification time, digitization time or a date in the filename', async () => {
    const file = new File([jpeg(tiff(undefined, true, 0x9004))], '2018-02-01.jpg', {
        lastModified: Date.parse('2018-02-01'),
    })
    expect(await readCaptureDate(file)).toBeUndefined()
    expect(await readCaptureDate(new Blob(['Exif\0\0', tiff()]))).toBeUndefined()
})

it('skips large image chunks without reading their payloads before a PNG eXIf chunk', async () => {
    const image = Buffer.alloc(2 ** 20)
    const photo = new Blob([Buffer.from('89504e470d0a1a0a', 'hex'), word(image.length),
        'IDAT', image, word(0), word(tiff().length), 'eXIf', tiff(), word(0)])
    const slice = vi.spyOn(photo, 'slice')
    expect(await readCaptureDate(photo)).toBe('2024-02-29')
    expect(slice.mock.calls.every(([start, end]) => Number(end) - Number(start) <= 96)).toBe(true)
})

it('refuses oversized metadata before loading it and keeps pointers within the chunk', async () => {
    const png = Buffer.from('89504e470d0a1a0a', 'hex')
    const large = new Blob([tiff(), Buffer.alloc(512 * 1024)])
    const photo = new Blob([png, word(large.size), 'eXIf', large, word(0)])
    const slice = vi.spyOn(photo, 'slice')
    expect(await readCaptureDate(photo)).toBeUndefined()
    expect(slice.mock.calls.every(([start, end]) => Number(end) - Number(start) <= 12)).toBe(true)
    const truncated = new Blob([png, word(76), 'eXIf', tiff(), word(0)])
    expect(await readCaptureDate(truncated)).toBeUndefined()
})

it.each(['', 'Exif\0\0'])('skips odd-sized padded WebP chunks and supports prefix %j', async prefix => {
    const body = new Blob(['WEBPVP8 ', word(1, true), 'a\0EXIF',
        word(tiff().length + prefix.length, true), prefix, tiff()])
    expect(await readCaptureDate(new Blob(['RIFF', word(body.size, true), body]))).toBe('2024-02-29')
})

const heic = (reference = 0, offset = 6) => {
    const box = (type: string, payload: Blob) => new Blob([word(8 + payload.size), type, payload])
    const brand = box('ftyp', new Blob(['heic', word(0), 'mif1']))
    const item = box('infe', new Blob([word(2 << 24), word(3 << 16), 'Exif\0']))
    const list = box('iinf', new Blob([word(0), word(1).subarray(2), item]))
    const content = new Blob([word(offset), 'Exif\0\0', tiff()])
    const meta = (start: number) => box('meta', new Blob([word(0), list, box('iloc', new Blob([
        word(0), word(0x44000001), word((3 << 16) + reference),
        word(1).subarray(2), word(start), word(content.size),
    ]))]))
    return new Blob([brand, meta(brand.size + meta(0).size + 8), box('mdat', content)])
}

it('reads a local HEIC Exif item and ignores external references or bad TIFF offsets', async () => {
    expect(await readCaptureDate(heic())).toBe('2024-02-29')
    expect(await readCaptureDate(heic(1))).toBeUndefined()
    expect(await readCaptureDate(heic(0, 0xffffffff))).toBeUndefined()
})

it('ignores truncation, out-of-range pointers, invalid field layouts and read failures', async () => {
    const photo = jpeg()
    for (let end = 0; end < photo.size - 2; end++)
        expect(await readCaptureDate(photo.slice(0, end))).toBeUndefined()
    for (const at of [2, 4, 8, 30, 38, 42, 44, 48, 95]) {
        const bytes = tiff()
        bytes.fill(0xff, at, Math.min(bytes.length, at + 4))
        expect(await readCaptureDate(jpeg(bytes))).toBeUndefined()
    }
    vi.spyOn(photo, 'slice').mockImplementation(() => { throw new Error('unreadable') })
    await expect(readCaptureDate(photo)).resolves.toBeUndefined()
})
