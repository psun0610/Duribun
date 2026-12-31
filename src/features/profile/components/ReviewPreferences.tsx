'use client'

import { Input } from '@/components/ui/Field'
import { useState } from 'react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { Gender, Preferences } from '../preferences'
import s from './ReviewPreferences.module.scss'

export function GenderField({value,change,disabled}:{
    value:Gender|null; change:(next:Gender|null)=>void; disabled:boolean
}) {
    return <div className={s.field}>
        <span>성별 (선택)</span>
        <SegmentedControl<Gender|''> ariaLabel="성별" value={value??''} disabled={disabled}
            options={[{label:'여성',value:'female'},{label:'남성',value:'male'},{label:'선택 안 함',value:''}]}
            onChange={next=>change(next||null)}/>
        <Input type="hidden" name="gender" value={value??''}/>
        <small>여성의 후기는 핑크, 남성의 후기는 하늘색으로 표시돼요. 선택하지 않으면 두 색 중 하나가 자동으로 정해져요.</small>
    </div>
}

export function ReviewPreferences({initial,disabled}:{initial:Preferences;disabled:boolean}) {
    const [gender,setGender]=useState(initial.gender)
    return <GenderField value={gender} change={setGender} disabled={disabled}/>
}
