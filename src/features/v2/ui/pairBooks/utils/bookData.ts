import { partBytes } from '../../../types'
import { preparePhoto } from '../../utils/photo.utils'
import type { Picture, Snapshot, Draft } from '../types/books.types'

export const fresh = ():Draft=>({body:'',sky:-1,lines:[],redo:[]})
export const blank = (src='',frame=1):Picture=>({src,photo:null,scale:1,x:0,y:0,ratio:1,frame})
export const todayKst = (now=Date.now())=>new Date(now+32400000).toISOString().slice(0,10)
export const sessionUrl = (account?:string,space?:string) =>
    account && space ? '/api/pair-books?account='+encodeURIComponent(account)+'&space='+encodeURIComponent(space) : ''

export class BookError extends Error {
    constructor(public status:number) {
        super(status===409 ? '상대가 먼저 변경했어요. 다시 확인해 주세요.' :
            status===403 ? '커플 연결을 확인해 주세요.' :
            status===400 ? '내용을 확인하고 다시 시도해 주세요.' :
                '연결을 확인하고 다시 시도해 주세요.')
    }
}

export async function requestBook(url:string, init?:RequestInit) {
    const r = await fetch(url, {cache:'no-store',...init})
    if (!r.ok) throw new BookError(r.status)
    return r.json()
}

export async function getSnapshot(url:string):Promise<Snapshot> {
    const result:Snapshot = await requestBook(url)
    return {...result,album:result.album.map(p=>({...p,src:url+'&op=photo&id='+p.photo}))}
}

export function updateBooks(url:string,data:object,file?:File) {
    if (!file) return requestBook(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    const body = new FormData()
    body.set('input',JSON.stringify(data))
    body.set('file',file)
    return requestBook(url,{method:'POST',body})
}

export async function frameFile(file:File) {
    const ready = await preparePhoto(file)
    if ('error' in ready) throw new Error(ready.error)
    if (ready.file.size<=partBytes) return ready.file
    const src=URL.createObjectURL(ready.file)
    const canvas=document.createElement('canvas')
    try {
        const img=new Image()
        img.src=src
        await img.decode()
        for(const max of [2048,1440,1024]) {
            const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight))
            canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio))
            canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio))
            canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
            const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',.9))
            if(blob?.size && blob.size<=partBytes) return new File([blob],'frame.webp',{type:blob.type})
        }
        throw new Error('더 작은 사진을 골라 주세요.')
    } finally {
        URL.revokeObjectURL(src)
        canvas.width=canvas.height=0
    }
}
