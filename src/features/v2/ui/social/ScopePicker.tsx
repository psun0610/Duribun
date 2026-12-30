import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { scopes } from '../../social/model'
import s from './Social.module.scss'

export function ScopePicker({value=null,change}:{value?:number|null;change?:(scope:number)=>void}) {
    return <SegmentedControl variant="custom" className={s.segment} ariaLabel="추천 공개 범위"
        value={value} disabled={!change} onChange={scope=>change?.(scope)}
        options={scopes.map((label,value)=>({value,label}))}/>
}
