import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Check, Clock3, Heart, Mail, Map, PawPrint } from 'lucide-react'

import type { Category } from '../types'
import type { NotebookProps } from './types/ui.types'
import { STAGES, STAMPS, categoryKeys, COUNTRY, SLOTS } from './const/journal.const'
import { regionOf } from './utils/map.utils'
import { Duri } from './MapView'
import { Modal } from './Modal'
import styles from './Journal.module.scss'

const Growth = ({places}:Pick<NotebookProps,'places'>) => {
    const [chapter,setChapter] = useState<number>()
    const [playing,setPlaying] = useState(false)
    useEffect(() => {
        if (!playing || chapter === undefined) return
        const timer = setTimeout(() => {
            if (chapter + 1 === STAGES.length) {
                setPlaying(false)
                setChapter(undefined)
            } else setChapter(chapter + 1)
        },1800)
        return () => clearTimeout(timer)
    },[chapter,playing])
    const count = chapter === undefined ? places.length : STAGES[chapter][0]
    const stage = STAGES.filter(([n]) => n <= count).at(-1)
    const next = STAGES.find(([n]) => n > places.length)
    const regions = [...new Set(places.map(regionOf).filter(Boolean))]
    return <>
        <div className={styles.journey}>
            <svg viewBox="0 0 360 372" aria-hidden>
                <path d={COUNTRY} fill="#e7edc9" stroke="white" strokeWidth="6"/>
                <path d="M100 83Q153 87 160 163T123 306M153 90Q228 64 254 83M168 171Q258 146 237 191T264 261M223 30Q183 93 210 129T165 210L191 271" stroke="#fffadd" strokeWidth="4" fill="none"/>
                <path d="M94 92Q160 78 175 89T220 75M215 149Q190 176 211 202T257 269M190 130Q158 176 112 184" stroke="#79c1c2" fill="none"/>
                {regions.map(r => SLOTS[r] && <g key={r} transform={'translate('+SLOTS[r].join(' ')+')'}>
                    <circle r="28" fill="#61af7f" opacity=".45"/>
                    <rect x="-21" y="-13" width="42" height="26" rx="13" fill="var(--pine)"/>
                    <text textAnchor="middle" y="5" fill="white" fontSize="14" fontWeight="700">{r}</text>
                </g>)}
            </svg>
            <span>우리 기록 · {places.length}곳</span>
            <div style={{width:count >= 10 ? '29%' : count >= 3 ? '26%' : count ? '23%' : '19%'}}>
                <Duri count={count}/>
            </div>
        </div>
        <div className={styles.row} aria-live="polite">
            <h3>{stage?.[1]}</h3><small>{regions.length}개 지역 · {places.length}곳</small>
        </div>
        {chapter === undefined && next && <small>{next[0]-places.length}곳 더 가면 {next[1]}가 돼요.</small>}
        <div className={styles.steps}>
            {STAGES.map(([n],i) => <button key={n} aria-pressed={chapter === i}
                onClick={() => {setPlaying(false);setChapter(i)}}>{n}곳</button>)}
        </div>
        <div className={styles.row}>
            <button aria-pressed={chapter === undefined} onClick={() => {
                setPlaying(false);setChapter(undefined)
            }}>우리 기록 · {places.length}곳</button>
            <button className={styles.dark} onClick={() => {
                if (!playing) setChapter(0)
                setPlaying(!playing)
            }}>{playing ? '일시정지' : '처음부터 재생'}</button>
        </div>
    </>
}

export const Notebook = ({sheet,open,places,walking,setWalking,onMap,onDue}:NotebookProps) => {
    const [stamp,setStamp] = useState<Category>()
    const close = () => open()
    const current = STAGES.filter(([n]) => n <= places.length).at(-1)
    const next = STAGES.find(([n]) => n > places.length)
    if (sheet === 'settings') return <Modal title="홈 지도 설정" close={close}>
        <small>이 기기에만 적용돼요.</small>
        <div className={styles.menus}>
            {[true,false].map(value => <button key={String(value)} aria-pressed={value === walking}
                onClick={() => {setWalking(value);close()}}>
                {value ? <PawPrint size={18}/> : <Map size={18}/>}
                <span>{value ? '두리와 산책' : '지도만 보기'}</span>
                {value === walking && <Check size={18}/>}
            </button>)}
        </div>
    </Modal>
    if (sheet === 'legend') return <Modal title="도장 읽는 법" close={close}>
        <div className={styles.legend}>
            <Mail/><span>내가 후기를 남길 차례예요.</span>
            <Clock3/><span>상대 후기를 기다리고 있어요. 둘 다 작성하면 서로의 후기가 열려요.</span>
            <Heart/><span>하트 옆 숫자는 둘의 평균이에요.</span>
        </div>
        <button className={styles.primary} onClick={onDue}>내 차례 보기</button>
    </Modal>
    if (sheet === 'growth') return <Modal title="두리의 성장 여행" close={close}><Growth places={places}/></Modal>
    if (sheet !== 'book') return null
    const pose = stamp && places.some(p => p.category === stamp) ? STAMPS[stamp][1] : 'hello'
    return <Modal title="두리의 수첩" close={close}>
        <div className={styles.pose}><Image unoptimized loading="eager" key={pose} src={'/duri/'+pose+'.webp'} alt="두리" width={138} height={145}/></div>
        <div className={styles.row}><h3>{current?.[1]}</h3><small>도장 {places.length}개</small></div>
        {next && <progress aria-label="다음 성장까지 모은 발자국" value={places.length} max={next[0]}/>}
        <div className={styles.stamps}>
            {categoryKeys.map(c => {
                const amount = places.filter(p => p.category === c).length
                const [label,image] = STAMPS[c]
                return <button key={c} disabled={!amount} aria-pressed={!!amount && c === stamp}
                    onClick={() => setStamp(c === stamp ? undefined : c)}>
                    <Image unoptimized loading="eager" src={'/duri/'+image+'.webp'} alt="" width={65} height={65}/>{label} {amount}
                </button>
            })}
        </div>
        <button className={styles.dark} onClick={() => open('growth')}>성장 보기</button>
        <button onClick={() => onMap()}>전국 지도 보기</button>
    </Modal>
}
