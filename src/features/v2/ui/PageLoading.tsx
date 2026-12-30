'use client'

import { useLayoutEffect } from 'react'
import { CalendarCheck, ChevronLeft, Heart, Star } from 'lucide-react'
import { Button, Input, Textarea, MenuItem, MenuList } from '@/components/ui'
import { settlePage } from '@/components/ui/BottomSheet/pageEntry'
import { dayLabel } from './days/utils/day.utils'
import { dayInKorea } from './utils/journal.utils'
import { PUSH_COPY, PUSH_GROUPS } from './const/push.const'
import { copy } from './const/journal.const'
import { scopes, permissions } from '../social/model'
import type { Target } from './types/ui.types'
import type { PageVariant } from './types/skeleton.types'
import { Skeleton } from './Skeleton'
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
        title:panel==='write'?'후기':panel==='photos'?'장소 사진':'장소 상세'}
}

const titles:Partial<Record<PageVariant,string>>={
    detail:'장소 상세',writer:'후기',photoSettings:'장소 사진',day:'데이트 기록',dayEdit:'하루 꾸미기',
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
            <MenuList>
                <MenuItem icon={<CalendarCheck aria-hidden/>} label={copy.visited} disabled/>
                <MenuItem icon={<Heart aria-hidden/>} label={copy.candidate} disabled/>
            </MenuList>
        </> : <>
            <h3>{candidate?'어디에 가고 싶나요?':'어디에 다녀왔나요?'}</h3>
            <Input disabled aria-label="지역" placeholder="지역"/>
            <Input disabled aria-label="장소명" placeholder="장소 이름을 입력해 주세요"/>
        </>
        case 'writer': case 'reviewFields': return <>
            {variant==='writer' && <Skeleton variant="results"/>}
            <h3>간편 별점</h3>
            <div className={styles.stars} aria-hidden>{[1,2,3,4,5].map(n=><Star key={n} size={32}/>)}</div>
            <Textarea disabled rows={2} aria-label="한 줄 후기" placeholder="한 줄 후기"/>
            <h3>다른 커플에게 추천하고 싶나요?</h3>
            <div className={styles.row}>{['추천','보통','비추천'].map(v=><Button key={v} variant="neutral" disabled>{v}</Button>)}</div>
        </>
        case 'day': return <><Skeleton variant="results"/><h3>이날 함께 간 곳</h3><Skeleton variant="list"/></>
        case 'dayEdit': return <>
            <h3>대표 사진</h3><Skeleton variant="pickPhotos"/>
            <Input disabled placeholder="제목" aria-label="제목"/>
            <Textarea disabled rows={2} placeholder="한 줄" aria-label="한 줄"/>
            <h3>방문 순서</h3><Skeleton variant="list"/>
        </>
        case 'monthly': {
            const [year,month]=dayInKorea().split('-')
            return <><Button variant="neutral" disabled>{year}년 {Number(month)}월</Button>
                <Skeleton variant="results"/><h3>우리, 뭐 하며 보냈지?</h3><Skeleton variant="list"/></>
        }
        case 'taste': return <><h3>취향 일치도</h3><Skeleton variant="results"/>
            <h3>우리 커플 인생 맛집</h3><Skeleton variant="list"/></>
        case 'friends': return <><Button variant="primary" disabled>친구 초대 또는 코드 입력</Button><Skeleton variant="friendList"/></>
        case 'push': return <>
            <div className={styles.row}><strong>{PUSH_COPY.master}</strong><Skeleton variant="action"/></div>
            {PUSH_GROUPS.map(group=><section key={group.title}><h3>{group.title}</h3>
                {group.options.map(([id,label,Icon,desc])=><div className={styles.row} key={id}>
                    <Icon size={19}/><span>{label}<small>{desc}</small></span><Skeleton variant="action"/>
                </div>)}
            </section>)}
        </>
        case 'sharing': return <>
            <strong>내 후기를 활용한 추천</strong>
            <div className={styles.row}>{scopes.map(v=><Button key={v} variant="neutral" disabled>{v}</Button>)}</div>
            <div className={styles.row}>상대가 허용한 범위<Skeleton variant="action"/></div>
            <strong>공유할 정보</strong>
            {permissions.map(v=><div className={styles.row} key={v}>{v}<Skeleton variant="action"/></div>)}
        </>
        case 'photoSettings': return <><h3>사진 공개 설정</h3><Skeleton variant="album"/></>
        case 'detail': return <><Skeleton variant="results"/><Skeleton variant="recordBody"/></>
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
    const date=path?.split('/')[1]
    const title=variant==='day' && date && /^\d{4}-\d{2}-\d{2}$/.test(date)?dayLabel(date):
        path==='add'?'어디에 남길까요?':path==='add/candidate'?copy.candidate:titles[variant]
    return <main className={styles.page} data-loading-page={variant} aria-busy="true">
        <header className={styles.header}>
            <a href="/app/places" aria-label="홈으로"><ChevronLeft size={22}/></a>
            <h1>{title}</h1>
        </header>
        <PendingBody variant={variant} path={path}/>
    </main>
}
