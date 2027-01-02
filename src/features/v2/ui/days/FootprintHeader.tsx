import { Skeleton as Bone } from '@/components/ui/Skeleton'
import type { ReactNode } from 'react'
import { ListHeading } from '../ListHeading'
import header from '../ListHeading.module.scss'
import { Button } from '@/components/ui'
import { ListFilterButton } from '../FootprintSort'
import { Skeleton } from '../Skeleton'
import type { Mode } from './types/day.types'
import orderUI from '../FootprintSort.module.scss'
import journal from '../Journal.module.scss'
import s from './Diary.module.scss'

type HeaderProps = {
    mode:Mode
    pending?:boolean
    total?:number
    due?:boolean
    dueCount?:number
    toggleDue?:()=>void
    choosing?:boolean
    choose?:()=>void
    children?:ReactNode
}

export function FootprintHeader({mode,pending,total,due,dueCount=0,toggleDue,choosing,choose,children}:HeaderProps){
    return <ListHeading title="우리의 발자국" total={total} pending={pending} accessory={
        pending ? <span aria-hidden className={header.pendingDue}><Skeleton variant="action"/></span>
                : (dueCount>0 || due) && <Button variant="neutral" className={orderUI.segment} onClick={toggleDue}
                    aria-label={(due?'내 차례 필터 해제':'내 차례만 보기')+', '+dueCount} aria-pressed={due}>
                    <span>내 차례 {dueCount}</span>
                </Button>
    }>
        <ListFilterButton view label={mode} accessibleName={mode+' 보기 변경'} open={!!choosing} active={false} onOpen={choose}/>
        {children ?? <ListFilterButton label="최신순" accessibleName={mode+' 정렬, 최신순'} open={false} active={false}/>}
    </ListHeading>
}

export function FootprintBodyLoading({mode}:{mode:Mode}){
    if(mode==='날짜별') return <div className={s.daysPending} role="status" aria-label="날짜별 기록 불러오는 중" data-skeleton="days">
        {[0,1].map(i=><div className={s.dateCard} key={i}>
            <Bone className={s.dayCover}/>
            <span className={s.caption}>
                <Bone className={s.dayTitle}/>
                <span className={s.meta}><Bone className={s.dateLine}/><Bone className={s.countLine}/></span>
            </span>
        </div>)}
    </div>
    if(mode==='갤러리') return <div className={s.galleryGrid} aria-hidden>
        {Array.from({length:9},(_,i)=><Bone key={i} className={s.galleryBone}/>)}
    </div>
    return <Skeleton variant="footprints"/>
}

export function FootprintsLoading({atlas=false}:{atlas?:boolean}){
    const mode=atlas?'장소별':'날짜별'
    return <section className={journal.records+' '+s.diary} data-footprints={atlas?'map':'home'} data-mode={mode} aria-busy>
        <FootprintHeader mode={mode} pending/>
        <FootprintBodyLoading mode={mode}/>
    </section>
}
