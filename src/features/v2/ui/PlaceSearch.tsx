import { BottomCTA, FixedBottomCTA } from '@/components/ui/BottomCTA'
import { SearchField } from '@/components/ui/SearchField'
import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, MapPin, Search } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Input, Select } from '@/components/ui/Field'
import type { Hit, Match } from '../types'
import { REGION_NAMES } from './const/map.const'
import { copy } from './const/journal.const'
import type { useRegistrationSearch } from './hooks/useRegistrationSearch'
import { keyword, validEntry, type PlaceEntry } from './utils/registrationSteps'
import { province } from './utils/map.utils'
import { Skeleton } from './Skeleton'
import r from './Register.module.scss'

interface EntryProps {
    mapEntry?:boolean
    initial: PlaceEntry
    submit: (value:PlaceEntry, direct:boolean) => void
    cancel?: () => void
}

export function RegistrationEntry({initial,submit,cancel,mapEntry}:EntryProps) {
    const [value,setValue] = useState(initial)
    const ready = validEntry(value)
    const unchanged = !!cancel && keyword(initial) === keyword(value)
    const tooLong = !unchanged && keyword(value).length > 80
    const commit = (direct:boolean) => {
        if (ready && (direct || !tooLong)) submit({...value,name:value.name.trim()},direct)
    }
    return <form data-cta-form className={r.entry} onSubmit={event => {event.preventDefault();commit(false)}}>
        <label>장소명
            <Input aria-label="장소명" placeholder="장소 이름을 입력해 주세요" value={value.name} required
                enterKeyHint="search" autoComplete="off" maxLength={80}
                aria-describedby={tooLong?'query-limit':undefined}
                onChange={event=>setValue({...value,name:event.target.value})}/>
        </label>
        <label>지역
            <Select aria-label="지역" required value={value.region}
                onChange={event=>setValue({...value,region:event.target.value})}>
                <option value="" disabled>시도 선택</option>
                {REGION_NAMES.map(region=><option key={region}>{region}</option>)}
            </Select>
        </label>
        {tooLong && <p role="alert" id="query-limit">검색하려면 장소명을 77자 이내로 줄여 주세요.</p>}
        <FixedBottomCTA className={r.entryActions}>
            <Button variant="primary" size="lg" type="submit" disabled={!ready || tooLong}>
                <Search size={18} aria-hidden/>{unchanged ? '돌아가기' : '장소 검색하기'}
            </Button>
            {cancel ? <Button variant="ghost" onClick={cancel}>취소</Button> :
                <Button variant="neutral" disabled={!ready} onClick={()=>commit(true)}>
                    <MapPin size={18} aria-hidden/>{mapEntry?'지도에서 직접 추가':'주소 직접 입력'}
                </Button>}
        </FixedBottomCTA>
    </form>
}

interface SearchProps {
    mapEntry?:boolean
    entry:PlaceEntry
    lookup:ReturnType<typeof useRegistrationSearch>
    revise:()=>void
    direct:()=>void
    choose:(item:Hit,query:string,region:string)=>void
    visiting?:boolean
    existing:(match:Match,query:string,region:string)=>void
}

export function PlaceSearch({entry,lookup,revise,direct,choose,existing,visiting,mapEntry}:SearchProps) {
    const {result,error,loading,search,more,query,draft,setDraft,scroll:scrollRef} = lookup
    const list = useRef<HTMLDivElement>(null)
    const [change,setChange]=useState<{hit:Hit;region:string;match?:Match}>()
    const submitted=draft.trim()===query
    const hits = submitted ? result?.hits ?? [] : []
    const select=(hit:Hit,region:string,match?:Match)=>{
        setChange(undefined)
        if(match) existing(match,query,region)
        else choose(hit,query,region)
    }
    useLayoutEffect(()=>{
        if (submitted && list.current) list.current.scrollTop = scrollRef.current
    },[query,submitted,scrollRef])
    return <div className={r.search}>
        <form role="search" className={r.visitDate} onSubmit={event=>{
            event.preventDefault()
            event.currentTarget.querySelector('input')?.blur()
            void search(entry,draft)
        }}>
            <SearchField value={draft} aria-label="검색어"
                maxLength={80} placeholder="지역이나 장소명 검색" onChange={e=>setDraft(e.target.value)}/>
            <Button size="icon" variant="primary" type="submit" aria-label="검색" disabled={!draft.trim() || (submitted && loading)}>
                <Search size={19} aria-hidden/>
            </Button>
        </form>
        <div ref={list} className={r.results} role="region" aria-label="장소 검색 결과" aria-busy={submitted && loading}
            onScroll={({currentTarget:node})=>{
                if(!submitted) return
                scrollRef.current=node.scrollTop
                if (node.scrollTop>0 && !loading && !error && result?.nextPage &&
                    node.scrollHeight-node.scrollTop-node.clientHeight<72) void more()
            }}>
            {hits.map(item=>{
                const match = result?.matches?.find(row=>row.providerId===item.providerId)
                const region=province(item.roadAddress || item.address)
                return <Button variant="neutral" key={item.providerId} className={r.place}
                    disabled={!region} onClick={()=>region!==entry.region ? setChange({hit:item,region,match}) : select(item,region,match)}>
                    <span className={r.pin}><MapPin size={21} aria-hidden/></span>
                    <span className={r.placeText}>
                        <b>{item.name}</b>
                        <small>{item.roadAddress || item.address}</small>
                        {match && <strong>{match.kind==='visited' ? (visiting?'재방문 기록하기':'방문 기록 보기') :
                            match.kind==='legacy' ? copy.legacy : '이미 데이트 픽에 있어요'}</strong>}
                    </span>
                    <ChevronRight size={18} aria-hidden/>
                </Button>
            })}
            {submitted && loading && <Skeleton variant="results" label={hits.length?'다음 검색 결과':'장소 검색 중'}/>}
            {submitted && error && <p role="alert">{error}</p>}
            {submitted && !loading && !error && !hits.length && <p role="status">일치하는 장소가 없어요. 다른 검색어를 입력해 보세요.</p>}
            {submitted && !loading && (error || result?.nextPage) &&
                <Button variant="ghost" onClick={()=>void more()}>{error ? '다시 검색하기' : '더 보기'}</Button>}
            {!!hits.length && <small className={r.source}>카카오맵 검색 결과</small>}
        </div>
        <Button variant="neutral" className={r.query} onClick={revise} aria-label="수정">
            <span>{keyword(entry)}</span><b>장소명 수정</b>
        </Button>
        <Button variant="ghost" onClick={direct}>{mapEntry?'지도에서 직접 추가':'주소 직접 입력'}<ChevronRight size={16} aria-hidden/></Button>
        {change && <BottomSheet title="지역을 변경할까요?" close={()=>setChange(undefined)}>
            <p>선택한 {change.hit.name}의 주소는 {change.region}에 있어요. 기존 지역은 {entry.region}이에요.</p>
            <BottomCTA layout="row" className={r.actions}>
                <Button variant="neutral" onClick={()=>setChange(undefined)}>취소</Button>
                <Button variant="primary" onClick={()=>select(change.hit,change.region,change.match)}>지역 변경</Button>
            </BottomCTA>
        </BottomSheet>}
    </div>
}
