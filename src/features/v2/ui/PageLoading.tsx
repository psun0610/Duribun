'use client'

import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import photoGrid from './PhotoPreview.module.scss'
import { ReviewComment } from './ReviewComment'
import { Skeleton as Bone } from '@/components/ui/Skeleton'

import { DetailLoading, DetailHeading, PhotoCarouselLoading } from './DetailLoading'
import v from './Visits.module.scss'
import memory from './Memory.module.scss'
import { PushGroups } from './PushGroups'
import { QuickRating, RecommendationPicker } from './ReviewFields'
import { ScopePicker } from './social/ScopePicker'
import { AddPlaceMenu } from './JournalMenus'
import { useLayoutEffect } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Button, Input, Textarea } from '@/components/ui'
import { settlePage } from '@/components/ui/BottomSheet/pageEntry'
import { DayMeta, DayHeadingLoading } from './days/DayMeta'
import { ReportLoading } from './reports/ReportLoading'
import { PUSH_COPY } from './const/push.const'
import { copy } from './const/journal.const'
import social from './social/Social.module.scss'
import type { Target } from './types/ui.types'
import type { PageVariant } from './types/skeleton.types'
import { Skeleton } from './Skeleton'
import push from './Push.module.scss'
import w from './Writer.module.scss'
import styles from './PageLoading.module.scss'

export function pageShape(path:string):PageVariant | undefined {
    const [screen,,panel]=path.split('/')
    switch(screen){
        case 'book': return 'notebook'
        case 'add': return 'register'
        case 'place': return panel==='write'?'writer':panel==='photos'?'photoSettings':'detail'
        case 'day': return panel==='edit'?'dayEdit':'day'
        case 'monthly': case 'taste': case 'push': case 'sharing': case 'friends': return screen
    }
}

export function placeLoading(target:Target) {
    if (target.done) return {variant:'receipt' as const, title:'방문 기록을 남겼어요'}
    const panel=target.startPanel ?? (target.write?'write':'')
    const path='place/'+target.id+(panel?'/'+panel:'')
    return {pagePath:'/app/journal/'+path, variant:pageShape(path) ?? 'detail',
        title:panel==='write'?'후기':panel==='photos'?'사진 추가 및 관리':'장소 상세'}
}

const titles:Partial<Record<PageVariant,string>>={
    detail:'장소 상세',writer:'후기',photoSettings:'사진 추가 및 관리',day:'데이트 기록',dayEdit:'하루 꾸미기',
    monthly:'월간 리포트',taste:'우리 취향',push:PUSH_COPY.settings,sharing:'추천 공유 설정',
    friends:'친구 관리',notebook:'수첩',register:'다녀온 곳 남기기',room:'둘의 방',wardrobe:'옷장',
    guide:'두리와의 첫 만남',
}

type PendingProps = {variant:PageVariant;path?:string}

export function PendingBody({variant,path}:PendingProps) {
    const date=path?.split('/')[1]
    const candidate=date==='candidate'
    switch(variant){
        case 'register': return path==='add' ? <>
            <AddPlaceMenu/>
        </> : <>
            <div className={styles.registration} data-cta-form role="status" aria-label="장소 입력란 불러오는 중">
                <h3>{candidate?'어디에 가고 싶나요?':'어디에 다녀왔나요?'}</h3>
                <div>장소명<Bone/></div>
                <div>지역<Bone/></div>
                <FixedBottomCTA><Bone/><Bone/></FixedBottomCTA>
            </div>
        </>
        case 'writer': case 'reviewFields': return <div className={styles.writerFields} data-cta-form>
            {variant==='writer' && <Skeleton variant="results"/>}
            <QuickRating/>
            <div className={w.rubric}><Button variant="neutral" disabled>상세 평가</Button></div>
            <div className={w.commentGroup}><ReviewComment value="" count={0}/></div>
            <section className={w.verdict}><RecommendationPicker/></section>
            <section className={styles.photoField}><h3>사진과 공개 설정</h3><div className={memory.uploads}><Bone className={styles.photoTile}/></div></section>
            <FixedBottomCTA><Bone/></FixedBottomCTA>
        </div>
        case 'day': return <><div className={v.place}><DayMeta date={path?.split('/')[1]}/><PhotoCarouselLoading photos={3}/></div><Skeleton variant="action"/><h3>이날 함께 간 곳</h3><Skeleton variant="list"/></>
        case 'dayEdit': return <>
            <h3>대표 사진</h3><Skeleton variant="pickPhotos"/>
            <Input disabled placeholder="제목" aria-label="제목"/>
            <Textarea disabled rows={2} placeholder="한 줄" aria-label="한 줄"/>
            <h3>방문 순서</h3><Skeleton variant="list"/>
        </>
        case 'monthly': case 'taste': return <ReportLoading kind={variant}/>
        case 'friends': return <div className={social.friendSections}><Button variant="primary" disabled>친구 초대 또는 코드 입력</Button><Skeleton variant="friendList"/></div>
        case 'push': return <div className={push.options}>
            <div className={styles.row}><strong>{PUSH_COPY.master}</strong><Skeleton variant="action"/></div>
            <PushGroups/>
        </div>
        case 'sharing': return <div className={social.settings} role="status" aria-label="공유 설정 불러오는 중">
            <div className={social.row}><strong>내 후기를 활용한 추천</strong>
                <span className={styles.row}><Bone className={styles.link}/></span></div>
            <ScopePicker/>
            <Bone className={styles.note}/>
        </div>
        case 'photoSettings': return <>
            <section className={memory.photoField} data-manager><h3>사진</h3><Skeleton variant="action"/></section>
            <div className={photoGrid.strip} data-grid>{[0,1,2].map(key=><Bone key={key} className={styles.photoTile}/>)}</div>
            <FixedBottomCTA><Button variant="primary" disabled>완료</Button></FixedBottomCTA>
        </>
        case 'detail': return <DetailLoading/>
        case 'notebook': return <Skeleton variant="list"/>
        case 'wardrobe': return <><Skeleton variant="pickPhotos"/><h3>꾸미기</h3><Skeleton variant="album"/></>
        case 'room': case 'guide': return <Skeleton variant="deck"/>
        default: return <Skeleton variant={variant}/>
    }
}

// Direct entry is already on this page. Its first dialog must not slide over it.
export function PageLoading({variant,path}:PendingProps) {
    useLayoutEffect(()=>()=>{
        if(!path) return
        settlePage('/app/journal/'+path)
        const [screen,id,panel]=path.split('/')
        if(panel) settlePage('/app/journal/'+screen+'/'+id)
    },[path])
    const title=path==='add'?'어디에 남길까요?':path==='add/candidate'?copy.candidate:titles[variant]
    return <main className={styles.page} data-loading-page={variant} aria-busy="true">
        <header className={styles.header}>
            <a href="/app/places" aria-label="홈으로"><ChevronLeft size={22}/></a>
            <h1 aria-label={title}>{variant==='detail'?<DetailHeading/>:variant==='day'?<DayHeadingLoading/>:title}</h1>
            {variant==='detail' && <span className={v.loadingActions}><Bone className={v.loadingMenu}/><Bone className={v.loadingMenu}/></span>}
            {variant==='day' && <Bone className={v.loadingMenu}/>}
        </header>
        <PendingBody variant={variant} path={path}/>
    </main>
}
