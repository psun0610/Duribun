import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import { CalendarDays, ChevronDown, Heart } from 'lucide-react'
import { useId, useState } from 'react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { SkeletonImage } from '../SkeletonImage'
import { dayInKorea, message } from '../utils/journal.utils'
import { GuideHeader } from './GuideHeader'
import type { PairProps } from './types/guide.types'
import { dateLimits, options, togetherDays, validDay } from './utils/pair.utils'
import s from './Guide.module.scss'
import p from './Pair.module.scss'

function DatePicker({date, close, choose}: {date:string; close:()=>void; choose:(date:string)=>void}) {
    const today = dayInKorea()
    const [draft, setDraft] = useState(date || today)
    const [year, month, day] = draft.split('-').map(Number)
    const current = Number(today.slice(0, 4))
    const {months, days} = dateLimits(year, month, today)
    const earliest = Math.min(1900, Number((date || today).slice(0,4)))

    return <BottomSheet title="사귀기 시작한 날" close={close}>
        <div className={p.picker}>
            <strong aria-live="polite">D+{togetherDays(draft, today)}</strong>
            <div>
                <Select aria-label="연도" value={year} onChange={e => setDraft(validDay(+e.target.value,month,day,today))}>
                    {options(current - earliest + 1).map(n => <option key={n} value={current-n+1}>{current-n+1}년</option>)}
                </Select>
                <Select aria-label="월" value={month} onChange={e => setDraft(validDay(year,+e.target.value,day,today))}>
                    {options(months).map(n => <option key={n} value={n}>{n}월</option>)}
                </Select>
                <Select aria-label="일" value={day} onChange={e => setDraft(validDay(year,month,+e.target.value,today))}>
                    {options(days).map(n => <option key={n} value={n}>{n}일</option>)}
                </Select>
            </div>
            <p>사귄 첫날이 D+1이에요.</p>
            <Button variant="neutral" type="button" className={s.primary} onClick={() => choose(draft)}>이 날짜로 정하기</Button>
            {date && <Button variant="neutral" type="button" className={s.text} onClick={() => choose('')}>날짜 지우기</Button>}
        </div>
    </BottomSheet>
}

export function PairForm({session, editing, onContinue, onSkip}: PairProps) {
    const {state, busy} = session
    const id = useId()
    const [initial, setInitial] = useState(state)
    const [name, setName] = useState(state.name ?? '')
    const [date, setDate] = useState(state.pair?.startedOn ?? '')
    const [picker, setPicker] = useState(false)
    const [error, setError] = useState('')
    const count = Array.from(name.trim()).length
    const conflict = state.pair?.revision !== initial.pair?.revision || state.coupleId !== initial.coupleId
    const disabled = busy || count > 20 || (!editing && !count && !date) || (editing && !!initial.name && !count)

    const save = async (later = false) => {
        if (busy || conflict || (!later && disabled)) return
        setError('')
        const result = await session.save('pairSettings', {
            name: later ? '' : name.trim(), startedOn: later ? initial.pair?.startedOn ?? null : date || null,
            revision: initial.pair?.revision, coupleId: initial.coupleId,
        })
        if (result.ok) return onContinue()
        if (result.error === 'conflict') session.refresh()
        setError(message(result))
    }
    const fields = <form className={p.form} onSubmit={e => {e.preventDefault(); void save()}}>
        <div>
            <label htmlFor={id}><span id={id+'-label'}>우리 커플 이름</span><small id={id+'-count'}>{count} / 20</small></label>
            <Input id={id} value={name} placeholder="커플 이름 입력" autoComplete="off" disabled={busy}
                aria-labelledby={id+'-label'} aria-describedby={id+'-count'}
                aria-invalid={count > 20} onChange={e => setName(e.target.value)}/>
            {count > 20 && <span role="alert">20자 이내로 입력해 주세요.</span>}
        </div>
        <div>
            <label htmlFor={id+'-date'} id={id+'-date-label'}>사귀기 시작한 날</label>
            <Button variant="neutral" type="button" id={id+'-date'} aria-haspopup="dialog" disabled={busy}
                aria-labelledby={id+'-date-label '+id+'-date'} onClick={() => setPicker(true)}>
                <CalendarDays size={19}/>{date ? date.split('-').map((n,i) => Number(n) + ['년','월','일'][i]).join(' ') : '날짜 선택'}
                {date && <strong>D+{togetherDays(date, dayInKorea())}</strong>}<ChevronDown size={18}/>
            </Button>
        </div>
        <footer data-sheet-actions={editing||undefined}>
            {conflict ? <>
                <span role="alert">커플 정보가 바뀌었어요.</span>
                <Button variant="neutral" type="button" className={s.text} onClick={() => {
                    setName(state.name ?? '')
                    setDate(state.pair?.startedOn ?? '')
                    setInitial(state)
                    setError('')
                }}>최신 정보 불러오기</Button>
            </> : <>
                {error && <span role="alert">{error}</span>}
                <Button variant="neutral" type="submit" className={s.primary} disabled={disabled}>{editing ? '저장하기' : '다음'}</Button>
                {!editing && <Button variant="neutral" type="button" className={s.secondary} disabled={busy}
                    onClick={() => save(true)}>나중에 정하기</Button>}
            </>}
        </footer>
    </form>
    return <>
        {editing ? <BottomSheet steps={2} title="커플 정보" close={onContinue} busy={busy}>{fields}</BottomSheet> :
            <section className={s.page}>
                <GuideHeader step={1} skip={onSkip} busy={busy}/>
                <div><h1>반가워요!</h1><p>{state.partner?.displayName}님과 연결됐어요.</p></div>
                <div className={p.couple}>
                    {[state.self, state.partner].map((person, i) => <div key={i}>
                        <span>{person?.avatarUrl
                            ? <SkeletonImage unoptimized src={person.avatarUrl} width={94} height={94} alt=""/>
                            : Array.from(person?.displayName ?? '')[0]}</span>
                        <b>{person?.displayName}</b>
                    </div>)}
                    <Heart aria-hidden size={26} fill="currentColor"/>
                </div>
                {fields}
            </section>}
        {picker && <DatePicker date={date} close={() => setPicker(false)}
            choose={value => {setDate(value); setPicker(false)}}/>}
    </>
}
