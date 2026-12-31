import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { Heart, LockKeyhole, Map, MapPin } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { PetArt } from '../pet/PetArt'
import { GuideHeader } from './GuideHeader'
import type { GuideProps } from './types/guide.types'
import s from './Guide.module.scss'
import g from './First.module.scss'

const examples = [
    {src:'/start/cake.webp', alt:'딸기 생크림 케이크', text:'딸기가 듬뿍! 다음엔 한 조각씩 먹자.'},
    {src:'/guide/bakery.webp', alt:'딸기 토스트와 커피', text:'벚꽃 보면서 마신 커피가 제일 좋았어.'},
]

function Examples({names, large = false}: {names: string[]; large?: boolean}) {
    return <section className={g.examples} aria-label="둘 다 후기를 남긴 예시">
        <div className={g.gallery} data-size={large?'large':'small'}>
            {examples.map(({src,alt}) => <Image key={src} src={src} alt={alt} unoptimized width={210} height={210}/>)}
        </div>
        <div className={g.caption}>
            {!large && <strong>소담 케이크</strong>}<span>둘 다 후기를 남긴 예시</span>
        </div>
        {examples.map(({src,text}, i) => <div className={g.row} key={src}>
            <div><b>{names[i]}</b><p>{text}</p></div>
        </div>)}
    </section>
}

export function FirstGuide({session, onFinish, onBack, replayMap}: GuideProps) {
    const [localMap, setLocalMap] = useState(false)
    const {map,setMap}=replayMap ?? {map:localMap,setMap:setLocalMap}
    const [open, setOpen] = useState(false)
    const page = useRef<HTMLElement>(null)
    const title = useRef<HTMLHeadingElement>(null)
    const {self, partner, pair} = session.state
    const names = [self?.displayName || '나', partner?.displayName || '상대']
    const species = session.state.growth?.pet?.species ?? (pair?.pet?.accepted ? pair.pet.species : null)
    const pet = species && <span className={g.pet} aria-hidden>
        <PetArt species={species} count={session.state.growth?.xp ?? 0} item={session.state.growth?.item} pose={session.state.growth?.pose}/>
    </span>

    useEffect(() => {
        page.current?.scrollIntoView({block:'start',behavior:'instant'})
        title.current?.focus({preventScroll:true})
    }, [map])

    return <section ref={page} className={s.page}>
        <GuideHeader step={map ? 4 : 3} back={map ? () => setMap(false) : onBack}
            skip={map ? undefined : () => onFinish('skipped')} busy={session.busy}/>
        <div>
            <h1 ref={title} tabIndex={-1}>{map ? '다녀온 곳이 지도에 남아요' : '다녀온 곳을 남겨요'}</h1>
            {map ? <p className={g.description}>장소마다 둘의 사진과 후기를 다시 볼 수 있어요.</p> :
                <p>홈의 <strong>＋ 추가</strong>로 데이트 장소를 기록하고<br/>각자 후기를 남길 수 있어요.</p>}
        </div>
        {map ? <>
            <div className={g.map}>
                <span className={g.badge}><Map size={16}/>예시 지도</span>
                <Button variant="neutral" className={g.pin} type="button" aria-label="소담 케이크 핀, 두 사람의 후기 보기"
                    aria-haspopup="dialog" onClick={() => setOpen(true)}>
                    <b>소담 케이크</b>
                    <Image src={examples[0].src} alt="" unoptimized width={70} height={70}/>
                </Button>
                {pet}
            </div>
            <Examples names={names}/>
            {open && <BottomSheet title="소담 케이크" close={() => setOpen(false)}>
                <span className={g.location}><MapPin size={16}/>서울 마포구 4월 12일</span>
                <Examples names={names} large/>
            </BottomSheet>}
        </> : <>
            <div className={g.art} aria-hidden>
                <Heart size={32} fill="currentColor"/>
                <div><Image src={examples[1].src} alt="" unoptimized width={270} height={250}/></div>
                <div><Image src={examples[0].src} alt="" unoptimized width={270} height={250}/>
                    <span><MapPin size={15}/>소담 케이크</span>
                </div>
                {pet}
            </div>
            <div className={g.lock}><LockKeyhole size={38}/>
                <span>둘 다 후기를 남기면<br/>장소 사진과 후기를 함께 봐요.</span>
            </div>
        </>}
        <FixedBottomCTA.Single>
            <Button variant="primary" size="lg" type="button" disabled={session.busy}
            onClick={() => map ? onFinish('done') : setMap(true)}>{map ? '홈으로 가기' : '다음'}</Button>
        </FixedBottomCTA.Single>
    </section>
}
