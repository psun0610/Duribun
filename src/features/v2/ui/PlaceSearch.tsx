import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, MapPin, Search } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import type { Hit, Match } from '../types'
import { REGION_NAMES } from './const/map.const'
import { copy } from './const/journal.const'
import type { useRegistrationSearch } from './hooks/useRegistrationSearch'
import { keyword, validEntry, type PlaceEntry } from './utils/registrationSteps'
import { Skeleton } from './Skeleton'
import r from './Register.module.scss'

interface EntryProps {
    initial: PlaceEntry
    submit: (value:PlaceEntry, direct:boolean) => void
    cancel?: () => void
}

export function RegistrationEntry({initial,submit,cancel}:EntryProps) {
    const [value,setValue] = useState(initial)
    const ready = validEntry(value)
    const unchanged = !!cancel && keyword(initial) === keyword(value)
    const tooLong = !unchanged && keyword(value).length > 80
    const commit = (direct:boolean) => {
        if (ready && (direct || !tooLong)) submit({...value,name:value.name.trim()},direct)
    }
    return <form className={r.entry} onSubmit={event => {event.preventDefault();commit(false)}}>
        <label>지역
            <Select aria-label="지역" required value={value.region}
                onChange={event=>setValue({...value,region:event.target.value})}>
                <option value="" disabled>시도 선택</option>
                {REGION_NAMES.map(region=><option key={region}>{region}</option>)}
            </Select>
        </label>
        <label>장소명
            <Input aria-label="장소명" placeholder="장소 이름을 입력해 주세요" value={value.name} required
                enterKeyHint="search" autoComplete="off" maxLength={80}
                aria-describedby={tooLong?'query-limit':undefined}
                onChange={event=>setValue({...value,name:event.target.value})}/>
        </label>
        {tooLong && <p role="alert" id="query-limit">검색하려면 장소명을 77자 이내로 줄여 주세요.</p>}
        <div data-sheet-actions className={r.actions}>
            {cancel ? <Button variant="ghost" onClick={cancel}>취소</Button> :
                <Button variant="ghost" disabled={!ready} onClick={()=>commit(true)}>
                    주소 직접 입력
                </Button>}
            <Button variant="primary" size="lg" type="submit" disabled={!ready || tooLong}>
                {unchanged ? '돌아가기' : '주소 검색하기'}
            </Button>
        </div>
    </form>
}

interface SearchProps {
    entry:PlaceEntry
    lookup:ReturnType<typeof useRegistrationSearch>
    revise:()=>void
    direct:()=>void
    choose:(item:Hit)=>void
    visiting?:boolean
    existing:(match:Match)=>void
}

export function PlaceSearch({entry,lookup,revise,direct,choose,existing,visiting}:SearchProps) {
    const {result,error,loading,search,scroll:scrollRef} = lookup
    const list = useRef<HTMLDivElement>(null)
    const hits = result?.hits ?? []
    useLayoutEffect(()=>{
        if (list.current) list.current.scrollTop = scrollRef.current
    },[scrollRef])
    return <div className={r.search}>
        <Button variant="neutral" className={r.query} onClick={revise} aria-label="수정">
            <Search size={17} aria-hidden/><span>{keyword(entry)}</span><b>수정</b>
        </Button>
        <div ref={list} className={r.results} role="region" aria-label="장소 검색 결과" aria-busy={loading}
            onScroll={({currentTarget:node})=>{
                scrollRef.current=node.scrollTop
                if (node.scrollTop>0 && !loading && !error && result?.nextPage &&
                    node.scrollHeight-node.scrollTop-node.clientHeight<72) void search(entry,true)
            }}>
            {hits.map(item=>{
                const match = result?.matches?.find(row=>row.providerId===item.providerId)
                return <Button variant="neutral" key={item.providerId} className={r.place}
                    onClick={()=>match ? existing(match) : choose(item)}>
                    <span className={r.pin}><MapPin size={21} aria-hidden/></span>
                    <span className={r.placeText}>
                        <b>{item.name}</b>
                        <small>{item.roadAddress || item.address}</small>
                        {match && <strong>{match.kind==='visited' ? (visiting?'다시 방문 기록하기':'방문 기록 보기') :
                            match.kind==='legacy' ? copy.legacy : '이미 데이트 픽에 있어요'}</strong>}
                    </span>
                    <ChevronRight size={18} aria-hidden/>
                </Button>
            })}
            {loading && <Skeleton variant="results" label={hits.length?'다음 검색 결과':'장소 검색 중'}/>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && !hits.length && <p role="status">일치하는 장소가 없어요. 지역이나 장소명을 확인해 주세요.</p>}
            {!loading && (error || result?.nextPage) &&
                <Button variant="ghost" onClick={()=>void search(entry,true)}>{error ? '다시 검색하기' : '더 보기'}</Button>}
            {!!hits.length && <small className={r.source}>카카오맵 검색 결과</small>}
        </div>
        <Button variant="ghost" onClick={direct}>주소 직접 입력<ChevronRight size={16} aria-hidden/></Button>
    </div>
}
