import type { PendingPhoto, Session } from '../types/ui.types'
import { message, unavailable } from './journal.utils'

export interface VisitUpload {
    version?:number
    ids:string[]
    ordered?:boolean
}

export async function saveVisitPhotos(session:Session,id:string,photos:PendingPhoto[],progress:VisitUpload) {
    try {
        if(progress.version===undefined) {
            const detail=session.check(await session.api.run('detail',{id,location:false}))
            if(!detail.ok || detail.place?.id!==id) return message(detail.ok?unavailable():detail)
            progress.version=detail.place.version
        }
        for(const item of photos.slice(progress.ids.length)){
            const result=await session.save('upload',{id,capturedOn:item.capturedOn},item.file)
            if(!result.ok) return message(result)
            progress.ids.push(result.photoId??'')
            progress.version++
        }
        if(progress.ids.includes('')) return '사진을 저장했어요. 사진 관리에서 순서와 공개 설정을 확인해 주세요.'
        if(progress.ids.length>1 && !progress.ordered){
            const result=await session.save('orderPhotos',{id,version:progress.version,photoIds:progress.ids})
            if(!result.ok) return message(result)
            progress.ordered=true
            progress.version++
        }
        const photoConsents=Object.fromEntries(photos.flatMap((item,i)=>item.included?[[progress.ids[i],true]]:[]))
        if(Object.keys(photoConsents).length){
            const result=await session.save('updatePlace',{id,version:progress.version,photoConsents})
            if(!result.ok) return message(result)
        }
    } catch {
        return message(unavailable())
    }
}
