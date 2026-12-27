import { maxPhotoBytes } from './types'

export const safePath = (value: string) =>
    value.length <= 512 && value.split('/').every(part =>
        /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part)
    )

export const loadPhotoCodec = () => import('sharp')

export async function convertPhoto(bytes: Buffer, thumb = false, codec?: Awaited<ReturnType<typeof loadPhotoCodec>>) {
    if (!bytes.length || bytes.length > maxPhotoBytes) throw new Error('size')
    const { default: sharp } = codec ?? await loadPhotoCodec()
    const photo = sharp(bytes, { limitInputPixels: 64_000_000, failOn: 'warning' })
    const { format } = await photo.metadata()
    if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error('format')
    const size = thumb ? 384 : 2560
    // Decode and re-encode without EXIF, including when serving legacy uploads.
    return photo.rotate().resize(size, size, {
        fit: 'inside', withoutEnlargement: true,
    }).webp({ quality: thumb ? 78 : 88 }).toBuffer()
}
