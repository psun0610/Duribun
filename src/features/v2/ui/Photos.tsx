import { useState } from 'react'
import { Camera, X } from 'lucide-react'
import { maxPhotoBytes, photoUrl, type Place } from '../types'
import type { Session } from './types/ui.types'
import { message } from './utils/journal.utils'
import { SkeletonImage } from './SkeletonImage'
import { Gallery } from './Gallery'
import { Skeleton } from './Skeleton'
import loadingStyle from './Skeleton.module.scss'
import s from './Memory.module.scss'
import type { PhotoCategory } from '../types'
import styles from './Journal.module.scss'

interface Item { file:File; status:'ready'|'progress'|'done'|'error'; error?:string }
interface Props {
    session:Session
    place:Place
    categories?:Record<string,PhotoCategory>
    classify?:(id:string,category:PhotoCategory)=>void
    uploading:boolean
    setUploading:(value:boolean)=>void
}

export const Photos = ({session, place, categories, classify, uploading, setUploading}: Props) => {
    const [queue, setQueue] = useState<Item[]>([])
    const [id, setId] = useState<string>()
    const [error, setError] = useState('')
    const photos = place.photos?.filter(photo => photo.mine) ?? []
    const imageUrl = session.api.photo ?? photoUrl
    const current = photos.find(photo => photo.id === id)
    const locked = session.busy || uploading
    const upload = async (rows:Item[]) => {
        setUploading(true)
        const next = [...rows]
        try {
            for (const [index, row] of rows.entries()) {
                if (row.status !== 'ready') continue
                const {file} = row
                next[index] = {file, status:'progress'}
                setQueue([...next])
                const response = file.size > maxPhotoBytes || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
                    ? {ok:false,error:'invalid_photo'}
                    : await session.save('upload', {id:place.id}, file)
                next[index] = response.ok ? {file,status:'done'} : {file,status:'error',error:message(response)}
                setQueue([...next])
                if (['locked','unauthorized','forbidden'].includes(response.error ?? '')) break
            }
        } finally { setUploading(false) }
    }
    const remove = async (current: typeof photos[number]) => {
        if (!current?.mine || !window.confirm('내 사진을 지울까요? 삭제하면 복구할 수 없어요.')) return
        const response = await session.save('deletePhoto', { id:place.id, photoId:current.id })
        if (response.ok) setId(undefined)
        else setError(response.error==='photo_required'?'후기에는 사진이 한 장 이상 필요해요. 새 사진을 먼저 추가해 주세요.':message(response))
    }

    return <section className={styles.stack}>
        <div className={s.between}>
            <h3>사진 <small>{photos.length} / 10장</small></h3>
            {photos.length < 10 && <label className={styles.upload}>
                {uploading ? <Skeleton variant="action" label="사진 올리는 중"/> : <><Camera size={18}/>사진 추가</>}
                <input type="file" multiple disabled={locked} accept="image/jpeg,image/png,image/webp" onChange={event=>{
                    const files = Array.from(event.target.files ?? [])
                    event.target.value = ''
                    if(files.length > 10-photos.length) return setError('사진을 '+(10-photos.length)+'장까지 골라 주세요.')
                    setError('')
                    if(files.length) void upload(files.map(file=>({file,status:'ready'})))
                }}/>
            </label>}
        </div>
        {!!photos.length && <div className={s.uploads}>
            {photos.map((item,index)=><div key={item.id}>
                <button className={loadingStyle.preview} onClick={()=>setId(item.id)}>
                    <SkeletonImage src={imageUrl(item.path,true)} width={120} height={120} unoptimized alt={'내 사진 '+(index+1)}/>
                </button>
                <button aria-label={'내 사진 '+(index+1)+' 삭제'} disabled={locked} onClick={()=>remove(item)}><X size={16}/></button>
                {classify && <select aria-label={'사진 '+(index+1)+' 분류'} value={categories?.[item.id]??item.category??'private'}
                    onChange={event=>classify(item.id,event.target.value as PhotoCategory)}>
                    <option value="private">우리끼리</option>
                    <option value="place">장소나 음식</option>
                </select>}
            </div>)}
        </div>}
        <small>사진을 추가하거나 삭제하면 바로 반영돼요. 한 장당 10MiB 이하 JPEG, PNG, WebP</small>
        {error && <p role="alert">{error}</p>}
        <div aria-live="polite">
            {queue.map(({file, status, error}, index) => <div className={styles.row} key={index}>
                <small>{file.name}&ensp;{error ?? ({ready:'대기', progress:'올리는 중', done:'저장 완료', error:'실패'})[status]}</small>
                {status === 'error' && <button disabled={locked} onClick={() => upload(queue.map((item,i) =>
                    i === index ? {file,status:'ready'} : item))}>다시 올리기</button>}
            </div>)}
        </div>
        {current && <Gallery photos={photos} initial={photos.indexOf(current)} url={imageUrl} close={()=>setId(undefined)}/>}
    </section>
}
