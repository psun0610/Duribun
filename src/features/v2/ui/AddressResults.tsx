import { MapPin } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import type { AddressOption } from '../types'
import r from './Register.module.scss'

export function AddressResults({results,choose,busy}:{
    results:AddressOption[]
    choose:(item:AddressOption)=>void
    busy:boolean
}){
    return <div className={r.addressResults} role="region" aria-label="주소 검색 결과" aria-busy={busy}>
        {busy ? [0,1,2].map(id=><Skeleton key={id} className={r.addressPending}/>) :
            results.map(item=><Button key={item.address} type="button" variant="ghost" onClick={()=>choose(item)}>
                <MapPin size={17} aria-hidden/>
                <span>{item.address}
                    {(!item.precise || item.subtitle) && <small>{item.precise?item.subtitle:'지도에서 위치를 정해 주세요'}</small>}
                </span>
            </Button>)}
    </div>
}
