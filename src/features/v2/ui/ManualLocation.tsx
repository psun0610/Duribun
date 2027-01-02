import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SearchField } from '@/components/ui/SearchField'
import { AddressResults } from './AddressResults'
import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { useMap } from './hooks/useMap'
import { pinKey, usePinAddress } from './hooks/usePinAddress'
import { MapFailure, MapSurface } from './MapSurface'
import s from './MapView.module.scss'
import type { AddressOption, Pin } from '../types'
import type { Session } from './types/ui.types'
import { manualAddress } from './utils/registrationSteps'
import { hasPin, province } from './utils/map.utils'
import { unavailable } from './utils/journal.utils'
import r from './Register.module.scss'

type Props={
    session:Session
    region:string
    initial?:Pin
    address?:string
    locked:boolean
    confirm:(pin:Pin,address?:string,label?:string)=>void
}

export function ManualLocation({session,region,initial,address,locked,confirm}:Props){
    const [target,setTarget]=useState(initial)
    const [selected,setSelected]=useState(address || '')
    const [draft,setDraft]=useState<string>()
    const [results,setResults]=useState<AddressOption[]>([])
    const [error,setError]=useState('')
    const [busy,setBusy]=useState(false)
    const seq=useRef(0)
    const cache=useRef(new Map<string,AddressOption[]>())
    useEffect(()=>()=>{seq.current++},[])
    const map=useMap({mode:'pick',region,pins:[],start:target ?? null})
    const picker=map.picker
    const ready=map.progress==='ready'
    const [approximate,setApproximate]=useState(false)
    useEffect(()=>{
        if(ready && target)picker.current?.jumpTo({center:[target.longitude,target.latitude],zoom:approximate?15:16})
    },[picker,ready,target,approximate])
    const center=map.viewport?.camera.center
    const point=center && {latitude:center[1],longitude:center[0]}
    const same=!!target && pinKey(point)===pinKey(target)
    const valid=point && hasPin(point) && (map.picked || !!target) && !(same && approximate)
    const atAddress=!!selected && same && !approximate
    const searching=busy || results.length>0
    const reverse=usePinAddress(session,ready && valid && !atAddress && !searching ? point : undefined)
    const shown=selected && (same || !ready) ? selected : reverse.address
    const mismatch=!!province(shown) && province(shown)!==region
    const dirty=draft!==undefined && draft!==shown
    // Map taps and drags supersede an unfinished text query.
    useEffect(()=>{
        const instance=picker.current
        if(!ready || !instance || searching || (!dirty && !error))return
        const clearDraft=()=>reset()
        instance.on('movestart',clearDraft)
        return ()=>{instance.off('movestart',clearDraft)}
    },[ready,picker,dirty,error,searching])
    const disabled=locked || searching || dirty || !!error || mismatch || reverse.pending
    function accept(){
        if(disabled)return
        if(!ready && selected && target && !approximate)return confirm(target,selected)
        const instance=picker.current
        if(!valid || !instance || instance.isMoving())return
        const {lng:longitude,lat:latitude}=instance.getCenter()
        if(pinKey({latitude,longitude})!==pinKey(point))return
        confirm({latitude,longitude},atAddress?selected:undefined,shown)
    }
    function reset(value?:string){
        seq.current++
        setBusy(false)
        setResults([])
        setDraft(value)
        setError('')
    }
    function choose(item:AddressOption){
        reset()
        setSelected(item.address)
        setApproximate(!item.precise)
        setTarget({latitude:item.latitude,longitude:item.longitude})
    }
    async function search(){
        const filter=(draft ?? shown).trim()
        if(locked || busy || !filter)return
        const value=manualAddress(region,filter)
        if(province(value)!==region)return setError('선택한 지역과 달라요. 지역을 수정하거나 다른 주소를 입력해 주세요.')
        const known=cache.current.get(value)
        if(known){setError('');setResults(known);return}
        const current=++seq.current
        setError('')
        setBusy(true)
        const {api}=session
        const result=await (api.addresses ? api.addresses(value,region) : api.locate({address:value})).catch(unavailable)
        if(current!==seq.current)return
        setBusy(false)
        const checked=session.check(result)
        const options=checked.addresses ?? (checked.location?[{...checked.location,precise:true}]:[])
        if(!checked.ok || !options.length){
            setError(checked.ok?'주소를 찾지 못했어요. 다른 검색어를 입력하거나 지도에서 위치를 지정해 주세요.':'주소 검색에 실패했어요. 다시 시도해 주세요.')
            return
        }
        if(cache.current.size>=12)cache.current.clear()
        cache.current.set(value,options)
        setResults(options)
    }
    return <>
        <div className={r.addressLookup}>
            <form role="search" className={r.addressSearch} onSubmit={e=>{e.preventDefault();void search()}}>
                <SearchField aria-label="주소" placeholder={reverse.pending?'주소를 찾고 있어요':'도로명, 지번, 건물명 검색'}
                    value={draft ?? shown} maxLength={140}
                    onFocus={event=>event.currentTarget.select()}
                    onChange={e=>reset(e.target.value)}/>
                <Button size="icon" variant="primary" type="submit" aria-label="주소 검색" disabled={locked || busy || !(draft ?? shown).trim()}>
                    <Search size={19} aria-hidden/>
                </Button>
            </form>
            {error && <p role="alert">{error}</p>}
        </div>
        <div className={r.addressBox}>
            <div className={s.picker} inert={searching}>
                <MapSurface map={map} preview={{address:shown || region,live:!!shown}}>
                    <span aria-hidden="true" className={s.cross}/>
                </MapSurface>
            </div>
            {searching && <AddressResults results={results} busy={busy} choose={choose}/>}
        </div>
        {!searching && <MapFailure map={map}/>}
        {searching || dirty || error ? <Button variant="ghost" onClick={()=>reset()}>검색 취소</Button> : <>
            <small role="status">{mismatch?'선택한 지역과 달라요. 지역을 수정하거나 지도를 옮겨 주세요.':
                same && approximate?'도로를 찾았어요. 지도에서 정확한 위치를 짚어 주세요.':
                reverse.pending?'새 위치의 주소를 찾고 있어요.':
                ready && valid && !shown?'주소를 찾지 못했어요. 핀 위치만 기록할 수 있어요.':
                '지도를 누르거나 움직여 가운데 십자에 장소를 맞춰 주세요.'}</small>
            {ready && valid && !shown && !reverse.pending && <Button variant="ghost" onClick={reverse.retry}>주소 다시 찾기</Button>}
        </>}
        <FixedBottomCTA>
            <Button variant="primary" size="lg" type="button" disabled={disabled || (ready ? !valid : approximate || !selected || map.progress!=='failed')}
                onClick={accept}>{ready && valid && !shown && !reverse.pending?'핀 위치만 사용하기':'이 위치로 지정'}</Button>
        </FixedBottomCTA>
    </>
}
