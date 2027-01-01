import { Bookmark, Search, SlidersHorizontal, UserPlus } from 'lucide-react'
import { Button, SearchField } from '@/components/ui'
import type { DiscoverHeaderProps } from '../types/discoverHeader.types'
import s from './Social.module.scss'

export function DiscoverHeader({mine,bookmarks,text='',query,show,filterCount=0}:DiscoverHeaderProps) {
    return <>
        {!mine && <div className={s.row}><h2>발견</h2>
            <Button size="text" variant="custom" disabled={!show} onClick={()=>show?.('friends')}
                leftIcon={<UserPlus size={18}/>}>친구 관리</Button>
            {bookmarks && <Button variant="custom" aria-label="저장한 추천" onClick={()=>show?.('saved')}><Bookmark size={20}/></Button>}
        </div>}
        <div className={s.search}><Search size={19}/>
            <SearchField disabled={!query} value={text} aria-label="동네, 장소, 커플 검색" placeholder="발견 검색" onChange={e=>query?.(e.target.value)}/>
            {!mine && <Button size="filter" variant="custom" disabled={!show} aria-label={filterCount ? "필터 "+filterCount : "필터"} leftIcon={<SlidersHorizontal size={16}/>}
                onClick={()=>show?.('filter')} data-filtered={filterCount>0||undefined}><span>필터</span>{filterCount ? " "+filterCount : ""}</Button>}
        </div>
    </>
}
