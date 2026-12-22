import { useState } from 'react'
import Image from 'next/image'
import { Camera } from 'lucide-react'
import { maxPhotoBytes, photoUrl, type Place } from '../types'
import type { Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { Modal } from './Modal'
import styles from './Journal.module.scss'

interface Item { file:File; status:'ready'|'progress'|'done'|'error'; error?:string }
interface Props {
    session:Session
    place:Place
    uploading:boolean
    setUploading:(value:boolean)=>void
}

export const Photos = ({session, place, uploading, setUploading}: Props) => {
    const [queue, setQueue] = useState<Item[]>([])
    const [id, setId] = useState<string>()
    const [error, setError] = useState('')
    const photos = place.photos ?? []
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
    const remove = async () => {
        if (!current?.mine || !window.confirm('내 사진을 지울까요? 마지막 사진을 지워도 방문 기록은 남아요.')) return
        const response = await session.save('deletePhoto', { id:place.id, photoId:current.id })
        if (response.ok) setId(undefined)
        else setError(message(response))
    }

    return <section className={styles.stack}>
        <h3>함께 보는 사진 · {photos.length}장</h3>
        <p>{copy.photo}</p>
        {!!photos.length && <div className={styles.album}>
            {photos.map((item, index) => <button key={item.id} className={styles.tile}
                onClick={() => { setError(''); setId(item.id) }}>
                <Image src={imageUrl(item.path,true)} width={140} height={140} unoptimized
                    alt={(item.mine ? '내' : '상대') + ' 사진 ' + (index + 1)}/>
            </button>)}
        </div>}
        <small>방문당 10장 · 한 장에 최대 10MiB · JPEG · PNG · WebP</small>
        {photos.length < 10 ? <label className={styles.upload}>
            <Camera size={18}/>사진 추가하기
            <input type="file" multiple disabled={locked} accept="image/jpeg,image/png,image/webp" onChange={event => {
                const files = Array.from(event.target.files ?? [])
                event.target.value = ''
                if (files.length > 10 - photos.length) return setError('사진을 ' + (10 - photos.length) + '장까지 골라 주세요.')
                setError('')
                if (files.length) void upload(files.map(file => ({ file, status:'ready' })))
            }}/>
        </label> : <p>사진이 가득 찼어요. 내가 올린 사진을 지우면 자리가 생겨요.</p>}
        {error && <p role="alert">{error}</p>}
        <div aria-live="polite">
            {queue.map(({file, status, error}, index) => <div className={styles.row} key={index}>
                <small>{file.name} · {error ?? ({ready:'대기', progress:'올리는 중', done:'저장 완료', error:'실패'})[status]}</small>
                {status === 'error' && <button disabled={locked} onClick={() => upload(queue.map((item,i) =>
                    i === index ? {file,status:'ready'} : item))}>다시 올리기</button>}
            </div>)}
        </div>
        {current && <Modal title={current.mine ? '내가 올린 사진' : '상대가 올린 사진'}
            busy={locked} close={() => setId(undefined)}>
            <Image src={imageUrl(current.path)} className={styles.full} unoptimized alt="방문 사진" width={760} height={760}/>
            {error && <p role="alert">{error}</p>}
            {current.mine && <button onClick={remove} disabled={locked}>이 사진 지우기</button>}
        </Modal>}
    </section>
}
