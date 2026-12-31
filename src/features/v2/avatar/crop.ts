export type Point = { x: number; y: number }
export type Crop = Point & { zoom: number }
type Size = { width: number; height: number }
export const maxZoom = 5
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n))

// x and y are image offsets in units of the mask diameter, not screen pixels.
// The same transform applies to the preview, output, touch and keyboard controls.
export function constrain(size: Size, draft: Crop): Crop {
    const zoom = Math.max(1, Math.min(maxZoom, draft.zoom))
    const side = Math.min(size.width, size.height) / zoom
    return {
        zoom,
        x: clamp(draft.x, (size.width / side - 1) / 2),
        y: clamp(draft.y, (size.height / side - 1) / 2),
    }
}

export function sourceRect(size: Size, crop: Crop) {
    const {x, y, zoom} = constrain(size, crop)
    const side = Math.min(size.width, size.height) / zoom
    return {left: (size.width - side) / 2 - side * x, top: (size.height - side) / 2 - side * y, side}
}

export function frame(source: HTMLVideoElement | HTMLImageElement) {
    const video = source instanceof HTMLVideoElement
    const w = video ? source.videoWidth : source.naturalWidth
    const h = video ? source.videoHeight : source.naturalHeight
    if (!w || !h) throw Error('empty frame')
    const scale = Math.min(1, 2560 / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('canvas unavailable')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas
}

export async function readAlbumPhoto(file: File) {
    if (!/^image\/(jpeg|png|webp|avif|heic|heif|gif)$/i.test(file.type) || file.size > 32 * 1024 * 1024) {
        throw Error('unsupported file')
    }
    const url = URL.createObjectURL(file)
    try {
        const image = new Image()
        image.src = url
        await image.decode()
        return frame(image)
    } finally {
        URL.revokeObjectURL(url)
    }
}

export function cropPhoto(source: HTMLCanvasElement, crop: Crop) {
    const {left, top, side} = sourceRect(source, crop)
    const canvas = document.createElement('canvas')
    const size = Math.max(1, Math.min(512, Math.floor(side)))
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('canvas unavailable')
    // Never include hidden corners or source metadata in the approved image.
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, size, size)
    ctx.beginPath()
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, left, top, side, side, 0, 0, size, size)
    const result = canvas.toDataURL('image/jpeg', 0.88)
    if (!result.startsWith('data:image/jpeg;base64,')) throw Error('image encoding failed')
    return result
}
