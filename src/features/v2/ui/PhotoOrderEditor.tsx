import { BottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { useRef, useState } from 'react'
import type { Photo } from '../types'
import type { Session } from './types/ui.types'
import { unavailable } from './utils/journal.utils'
import { movePhoto } from './utils/photoOrder'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { OrderButtons, PhotoStrip } from './PhotoStrip'
import { SaveProgress } from './SaveProgress'
import { SkeletonImage } from './SkeletonImage'
import s from './PhotoOrderEditor.module.scss'

type Props={
    photos:Photo[];version:number;placeId:string;session:Session;url:(path:string,thumb?:boolean)=>string
    selected:string;close:()=>void;locked:boolean
}

export function PhotoOrderEditor({photos,version,placeId,session,url,selected,close,locked}:Props){
    const [initial]=useState({photos,version})
    const [ids,setIds]=useState(()=>photos.map(p=>p.id))
    const [current,select]=useState(selected)
    const [error,setError]=useState('')
    const [busy,setBusy]=useState(false)
    const saving=useRef(false)
    const first=photos[0]?.cover?1:0
    const index=Math.max(0,ids.indexOf(current))
    const items=ids.flatMap(id=>{
        const photo=photos.find(p=>p.id===id)
        return photo?[{id,src:url(photo.path),thumb:url(photo.path,true)}]:[]
    })
    const changed=initial.version!==version || items.length!==ids.length || photos.length!==ids.length
    const dirty=ids.some((id,i)=>id!==initial.photos[i]?.id)
    const move=(from:number,to:number)=>{
        if(busy||changed||Math.min(from,to)<first) return
        setIds(movePhoto(ids,from,to))
    }
    const save=async()=>{
        if(!dirty||changed||locked||saving.current) return
        saving.current=true
        setBusy(true)
        setError('')
        try{
            const result=await session.save('orderPhotos',{id:placeId,photoIds:ids,version}).catch(unavailable)
            if(result.ok) close()
            else setError(['conflict','invalid'].includes(result.error??'')
                ? '사진이 바뀌었어요. 닫고 다시 확인해 주세요.' : '순서를 저장하지 못했어요. 다시 시도해 주세요.')
        }finally{saving.current=false;setBusy(false)}
    }
    return <BottomSheet title="사진 순서 변경" busy={busy} close={close} className={s.sheet}>
        {changed ? <p role="alert">장소 정보가 바뀌었어요. 닫고 다시 확인해 주세요.</p> : <>
            <div className={s.preview}>
                <SkeletonImage src={items[index].src} fill unoptimized alt={'선택한 사진 '+(index+1)}/>
            </div>
            <div className={s.toolbar}>
                <strong aria-live="polite">{index+1} / {ids.length}{first===1 && index===0?'　대표 사진 고정':''}</strong>
                <OrderButtons index={index} count={ids.length} first={first} move={move} disabled={busy}/>
            </div>
            <PhotoStrip items={items} index={index} first={first} cover={first?ids[0]:undefined}
                move={move} disabled={busy} select={i=>select(ids[i])}/>
            {error && <p role="alert">{error}</p>}
            <BottomCTA.Single><Button variant="primary" type="button" onClick={save} disabled={!dirty||busy||locked}>순서 저장</Button></BottomCTA.Single>
        </>}
        {busy && <SaveProgress/>}
    </BottomSheet>
}
