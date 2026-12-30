import { Search, SlidersHorizontal, UserPlus } from 'lucide-react'
import { Button, SearchField } from '@/components/ui'
import type { DiscoverHeaderProps } from '../types/discoverHeader.types'
import s from './Social.module.scss'

export function DiscoverHeader({mine,text='',query,show,filterCount=0}:DiscoverHeaderProps) {
    return <>
        {!mine && <div className={s.row}><h2>발견</h2>
            <Button variant="custom" disabled={!show} onClick={()=>show?.('friends')}
                leftIcon={<UserPlus size={18}/>}>친구 관리</Button></div>}
        <div className={s.search}><Search size={19}/>
            <SearchField disabled={!query} value={text} aria-label="동네, 장소, 커플 검색" onChange={e=>query?.(e.target.value)}/>
            {!mine && <Button variant="custom" disabled={!show} leftIcon={<SlidersHorizontal size={16}/>}
                onClick={()=>show?.('filter')} data-filtered={filterCount>0||undefined}>필터{filterCount ? " "+filterCount : ""}</Button>}
        </div>
    </>
}
