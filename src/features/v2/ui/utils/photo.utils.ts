import { maxPhotoBytes } from '../../types'

const directTypes = new Set(['image/jpeg','image/png','image/webp'])
const phoneTypes = new Set(['image/heic','image/heif','image/heic-sequence','image/heif-sequence'])
const extensions:Record<string,string> = { jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp',
    heif:'image/heif', heic:'image/heic' }
const unsupported = 'JPG, PNG 또는 WebP 사진을 골라 주세요.'
const unreadable = '이 사진을 열 수 없어요. 다른 사진을 골라 주세요.'
const phoneError = '이 기기에서는 HEIC 사진을 열 수 없어요. JPG로 저장한 사진을 골라 주세요.'

export type PreparedPhoto = {file:File} | {error:string}

const encode = (canvas:HTMLCanvasElement, type:string) =>
    new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,type,.9))

// Keep originals that already fit. The server still verifies and re-encodes each file.
export const preparePhoto = async (file:File):Promise<PreparedPhoto> => {
    const suffix = file.name.split('.').pop()?.toLowerCase() ?? ''
    const type = file.type.toLowerCase() || extensions[suffix]
    if (type?.startsWith('video/') || ['mov','mp4','m4v','webm'].includes(suffix))
        return {error:'동영상은 올릴 수 없어요. 사진을 골라 주세요.'}
    const isPhone = phoneTypes.has(type)
    if (!isPhone && !directTypes.has(type)) return {error:unsupported}
    if (!file.size) return {error:unreadable}
    const url = URL.createObjectURL(file)
    const image = new Image()
    const canvas = document.createElement('canvas')
    try {
        image.src = url
        await image.decode()
        const {naturalWidth:width,naturalHeight:height} = image
        if (!width || !height) return {error:unreadable}
        if (!isPhone && file.size<=maxPhotoBytes && width*height<=64_000_000)
            return {file:file.type ? file : new File([file],file.name,{type,lastModified:file.lastModified})}
        const ctx = canvas.getContext('2d')
        if (!ctx) return {error:unreadable}
        const format = isPhone || type==='image/jpeg' ? 'image/jpeg' : 'image/webp'
        for (const edge of [2560,1920,1440]) {
            const scale = Math.min(1,edge/Math.max(width,height))
            canvas.width = Math.max(1,Math.round(width*scale))
            canvas.height = Math.max(1,Math.round(height*scale))
            ctx.drawImage(image,0,0,canvas.width,canvas.height)
            const blob = await encode(canvas,format)
            if (blob?.size && blob.size<=maxPhotoBytes && directTypes.has(blob.type)) {
                const name = file.name.replace(/\.[^.]*$/,'')+'.'+blob.type.split('/')[1]
                return {file:new File([blob],name,{type:blob.type,lastModified:file.lastModified})}
            }
        }
        return {error:'크기를 줄이지 못했어요. 더 작은 사진을 골라 주세요.'}
    } catch {
        return {error:isPhone ? phoneError : unreadable}
    } finally {
        URL.revokeObjectURL(url)
        image.removeAttribute('src')
        canvas.width = canvas.height = 0
    }
}
