import { PendingBody } from './PageLoading'
import { Button } from '@/components/ui/Button'
import { useEffect, useState } from 'react'
import { BellOff, Info } from 'lucide-react'
import type { Session } from './types/ui.types'
import { ALL_PUSH_KINDS, PUSH_COPY, PUSH_GROUPS } from './const/push.const'
import { BottomSheet } from '@/components/ui/BottomSheet'
import styles from './Push.module.scss'

export const PushPanel = ({push, close}: {push: NonNullable<Session['push']>; close: () => void}) => {
    const {value, error, saving, reload, save} = push
    const [help, setHelp] = useState(false)
    useEffect(() => { void reload() }, [reload])
    const blocked = value?.permission === 'denied'
    const unsupported = value?.permission === 'unsupported'
    const dismissed = error === PUSH_COPY.dismissed
    const on = !!value?.subscribed && value.enabled
    const canPair = value?.android?.canPair
    const active = on ? ALL_PUSH_KINDS.filter(id => value.kinds.includes(id)) : []
    const all = active.length === ALL_PUSH_KINDS.length
    const retryAndroid = error === PUSH_COPY.androidRetry || error === PUSH_COPY.webRetained
    const change = (next: number[]) => {
        if (!value || saving || unsupported) return
        if (blocked && !canPair) return setHelp(true)
        const migrate = !!canPair && !value.android?.bound && on && next.length > active.length
        void save(next.length > 0, next, migrate)
    }
    return <BottomSheet pagePath="/app/journal/push" title={PUSH_COPY.settings} close={close} className={styles.page} back="뒤로 가기">
        {!value && !error && <PendingBody variant="push"/>}
        {value && <div className={styles.options} aria-busy={saving}>
            <Button variant="neutral" type="button" role="switch" aria-checked={all} disabled={saving || unsupported}
                aria-description={!all && active.length ? '선택한 항목만 받고 있어요.' : undefined}
                onClick={() => change(all ? [] : ALL_PUSH_KINDS)}>
                <strong>{PUSH_COPY.master}</strong><i aria-hidden/>
            </Button>
            {saving && canPair && !on && <p role="status">{PUSH_COPY.androidPending}</p>}
            {unsupported && <p role="status">{PUSH_COPY.unavailable}</p>}
            {(blocked || dismissed || retryAndroid) && <div className={styles.warning} role="status">
                <strong><BellOff size={18} aria-hidden/>{retryAndroid ? error : blocked ? PUSH_COPY.blocked : PUSH_COPY.dismissed}</strong>
                {blocked && !canPair && <Button variant="neutral" type="button" onClick={() => setHelp(true)}>알림 허용 방법 보기</Button>}
                {retryAndroid && <Button variant="neutral" type="button" disabled={saving} onClick={reload}>다시 확인하기</Button>}
            </div>}
            {PUSH_GROUPS.map(({title, options}) => <fieldset key={title} disabled={saving || unsupported}>
                <legend>{title}</legend>
                {options.map(([kind, label, Icon, desc]) => {
                    const selected = active.includes(kind)
                    const toggle = () => change(selected ? active.filter(n => n !== kind) : [...active, kind])
                    return <Button variant="neutral" type="button" key={kind} role="switch" aria-checked={selected}
                        aria-label={label} aria-describedby={'push-desc-'+kind} onClick={toggle}>
                        <Icon aria-hidden size={19}/>
                        <span>{label}<small id={'push-desc-'+kind}>{desc}</small></span>
                        <i aria-hidden/>
                    </Button>
                })}
            </fieldset>)}
            <p className={styles.foot}><Info size={16} aria-hidden/>{on ? PUSH_COPY.importance : PUSH_COPY.off}</p>
        </div>}
        {error && !dismissed && !retryAndroid && <p role="alert">{error}</p>}
        {(error === PUSH_COPY.loadError || error === PUSH_COPY.saveError) &&
            <Button variant="neutral" type="button" disabled={saving} onClick={reload}>다시 확인하기</Button>}
        {help && <BottomSheet title="기기에서 알림 켜기" close={() => setHelp(false)}>
            {blocked ? <>
                <p>기기 설정 → 앱 → 두리번 → 알림에서 알림을 허용해 주세요.</p>
                <p>Chrome에서 열었다면 주소창 옆 사이트 정보 → 권한 → 알림을 확인해 주세요.</p>
                <Button variant="neutral" type="button" onClick={reload}>다시 확인하기</Button>
            </> : <Button variant="neutral" type="button" onClick={() => setHelp(false)}>확인</Button>}
        </BottomSheet>}
    </BottomSheet>
}
