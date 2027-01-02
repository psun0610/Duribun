import type { Footprints } from '../utils/footprintReviews'
import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui'
import type { Place } from '../../types'
import type { Session } from '../types/ui.types'
import { FootprintRow } from '../FootprintRow'
import { VirtualList } from '../VirtualList'
import { compareRegions } from '../const/map.const'
import { regionOf } from '../utils/map.utils'
import s from './Diary.module.scss'

interface Props {
    reviews:Footprints
    scores:ReadonlyMap<string,number>
    visits: Place[]
    session: Session
    onOpen:(id:string)=>void
    chooseArea?:(name:string)=>void
}

export function Regions({reviews,scores,visits,session,onOpen,chooseArea}:Props) {
    const [expanded,set]=useState<string>()
    // Only the places inside each region follow the selected sort.
    const groups=useMemo(()=>{
        const areas=new Map<string,Place[]>()
        for(const place of visits){
            const key=regionOf(place) || ''
            const group=areas.get(key)
            if(group)group.push(place)
            else areas.set(key,[place])
        }
        return [...areas].sort(([a],[b])=>compareRegions(a,b))
    },[visits])
    return <div className={s.areas}>{groups.map(([area,items])=>{
        const shown=expanded===area
        return <section key={area}>
            <Button variant="custom" aria-label={(area||'기타')+' '+items.length+'곳 보기'} aria-expanded={shown} onClick={()=>{
                set(shown?undefined:area)
                if(!shown && area)chooseArea?.(area)
            }}>
                <strong>{area || '기타'}</strong>
                <span>{items.length}곳</span>
                <ChevronDown size={16} aria-hidden/>
            </Button>
            {shown && <VirtualList items={items} estimate={122}>
                {place=><FootprintRow reviews={reviews} scores={scores} key={place.id} session={session} place={place} onOpen={onOpen}/>}
            </VirtualList>}
        </section>
    })}</div>
}
