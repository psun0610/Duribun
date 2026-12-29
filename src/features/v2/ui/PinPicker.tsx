import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { useState } from 'react'
import { Check, MapPin, X } from 'lucide-react'

import { MapFailure, MapSurface } from './MapSurface'
import type { PinPickerProps } from './types/map.types'
import { REGION_NAMES } from './const/map.const'
import { hasPin, province } from './utils/map.utils'
import { useMap } from './hooks/useMap'
import s from './MapView.module.scss'

const Editor = ({value,address,onChange}: PinPickerProps) => {
    const [region,setRegion] = useState(province(address ?? ''))
    const [hasMoved,setMoved] = useState(false)
    const map=useMap({mode:'pick',region,pins:[],start:hasMoved?null:value})
    const center=map.viewport?.camera.center
    const candidate=center && {longitude:+center[0].toFixed(6),latitude:+center[1].toFixed(6)}
    const isValid=candidate && hasPin(candidate)
    return <>
        <label>지도에서 찾을 지역
            <Select aria-label="지도에서 찾을 지역" value={region} onChange={event=>{setMoved(true);setRegion(event.target.value)}}>
                <option value="">전국</option>
                {REGION_NAMES.map(name=><option key={name}>{name}</option>)}
            </Select>
        </label>
        <div className={s.picker}>
            <MapSurface map={map}><span aria-hidden="true" className={s.cross}/></MapSurface>
        </div>
        <MapFailure map={map}/>
        <small>지도를 움직여 가운데 십자에 장소를 맞춰 주세요.</small>
        {candidate && !isValid && <small role="alert">대한민국 안에서 위치를 골라 주세요.</small>}
        <Button variant="neutral" type="button" className={s.confirm} disabled={!isValid || map.progress!=='ready'}
            onClick={()=>{if (isValid) onChange(candidate)}}><Check size={18}/>이 위치로 지정</Button>
    </>
}

export const PinPicker = ({value,address,onChange,expanded}: PinPickerProps) => {
    const [isOpen,setOpen]=useState(Boolean(expanded))
    return <div className={s.editor}>
        {isOpen && <Editor value={value} address={address} onChange={pin=>{onChange(pin);setOpen(false)}}/>}
        <Button variant="neutral" type="button" aria-expanded={isOpen} onClick={()=>setOpen(!isOpen)}>
            {isOpen?<X size={18}/>:<MapPin size={18}/>}
            {isOpen?'위치 지정 취소':value?'지정한 위치 변경':'지도에 핀 추가 (선택)'}
        </Button>
        {!isOpen && value && <Button variant="neutral" type="button" onClick={()=>onChange(null)}>지정한 위치 지우기</Button>}
    </div>
}
