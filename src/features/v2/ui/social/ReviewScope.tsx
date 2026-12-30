import { Skeleton as Bone } from '@/components/ui/Skeleton'
import {useEffect, useState} from 'react'
import {ChevronRight, LockKeyhole, UsersRound} from 'lucide-react'
import {Button} from '@/components/ui'
import {type Options, permissions, scopes} from '../../social/model'
import type {Session} from '../types/ui.types'
import {useSocial} from './client'
import w from '../Writer.module.scss'

type Props={
    session:Session; entry:string; direct:boolean; open:()=>void; locked:boolean
    photos:number; hasComment:boolean; vote:boolean; details:boolean; tags:boolean
}

export function ReviewScope({session,entry,direct,open,locked,photos,hasComment,vote,details,tags}:Props){
    const {request}=useSocial(session)
    const [data,setData]=useState<Options|null>()
    useEffect(()=>{
        if(direct)return
        let current=true
        void request('settings',{entry}).then(result=>{
            if(current)setData(result.ok ? result as Options : null)
        })
        return ()=>{current=false}
    },[request,entry,direct])
    if(direct || data?.manual)return <div className={w.visibility}>
        <b><LockKeyhole size={17} aria-hidden/>우리만 보기</b>
        <small>직접 등록한 장소는 공유되지 않아요.</small>
    </div>
    const mask=data ? data.complete?data.publishedFields??0:data.fields & data.partnerFields : 0
    const level=data && !data.excluded && mask ? data.complete?data.publishedScope??0:Math.min(data.scope,data.partner) : 0
    const chosen=[vote,true,details,tags,photos>0,hasComment]
    const names=permissions.flatMap((item,i)=>chosen[i] && (mask & (1<<i)) ?
        [i===4?'사진 '+photos+'장':item] : [])
    const Icon=level?UsersRound:LockKeyhole
    return <div className={w.visibility}>
        <Button variant="ghost" onClick={open} disabled={locked}>
            <Icon aria-hidden size={17}/>발견 공개 범위
            {data?<strong>{scopes[level]}</strong>:data===undefined?<Bone className={w.loading} label="공개 범위 확인 중"/>:null}
            <ChevronRight size={16} aria-hidden/>
        </Button>
        {data===null?<small role="alert">공개 범위를 확인하지 못했어요. 설정에서 다시 확인해 주세요.</small>:
            level?<small>{names.length?'내가 공유할 항목  '+names.join(', '):'공유할 항목 없음'}</small>:
            data?.excluded?<small>공유에서 제외한 방문이에요.</small>:
            data && photos>0?<small>허용한 사진도 두 사람이 동의해야 공유돼요.</small>:null}
    </div>
}
