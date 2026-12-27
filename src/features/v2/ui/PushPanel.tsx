import { useEffect, useState } from 'react'
import Image from 'next/image'
import { BellOff, Info } from 'lucide-react'
import type { Session } from './types/ui.types'
import { PUSH_COPY, PUSH_GROUPS } from './const/push.const'
import { Modal } from './Modal'
import journal from './Journal.module.scss'
import styles from './Push.module.scss'

export const PushPanel = ({push, close}: {push: NonNullable<Session['push']>; close: () => void}) => {
    const {value, error, saving, reload, save} = push
    const [prompt, setPrompt] = useState(false)
    const [help, setHelp] = useState(false)
    useEffect(() => { void reload() }, [reload])
    const blocked = value?.permission === 'denied'
    const unsupported = value?.permission === 'unsupported'
    const dismissed = error === PUSH_COPY.dismissed
    const on = !!value?.subscribed && value.enabled
    const canPair = value?.android?.canPair
    const canMigrate = canPair && !value?.android?.bound && on
    const retryAndroid = error === PUSH_COPY.androidRetry || error === PUSH_COPY.webRetained
    const change = () => {
        if (!value) return
        if (blocked && !canPair) return setHelp(true)
        if (value.permission === 'default' && !dismissed) return setPrompt(true)
        void save(!on, value.kinds)
    }
    return <Modal title={PUSH_COPY.settings} close={close} className={styles.page} back="뒤로 가기">
        {!value && !error && <p role="status">알림 설정을 불러오고 있어요.</p>}
        {value && <div className={styles.options} aria-busy={saving}>
            <button type="button" role="switch" aria-checked={on} disabled={saving || unsupported} onClick={change}>
                <strong>{PUSH_COPY.master}</strong><i aria-hidden/>
            </button>
            {canMigrate && <button type="button" disabled={saving} className={styles.transfer}
                onClick={() => void save(true, value.kinds, true)}>{PUSH_COPY.android}</button>}
            {saving && canPair && !on && <p role="status">{PUSH_COPY.androidPending}</p>}
            {unsupported && <p role="status">{PUSH_COPY.unavailable}</p>}
            {(blocked || dismissed || retryAndroid) && <div className={styles.warning} role="status">
                <strong><BellOff size={18} aria-hidden/>{retryAndroid ? error : blocked ? PUSH_COPY.blocked : PUSH_COPY.dismissed}</strong>
                {!retryAndroid && <p>{blocked ? '기기 설정에서 두리번의 알림을 허용해 주세요.' : '알림 없이도 앱에서 새 소식을 볼 수 있어요.'}</p>}
                {!canMigrate && <button type="button" disabled={saving} onClick={change}>
                    {canPair ? PUSH_COPY.androidSettings : blocked ? '알림 허용 방법 보기' : '다시 시도하기'}
                </button>}
            </div>}
            {PUSH_GROUPS.map(({title, options}) => <fieldset key={title} disabled={saving || !on}>
                <legend>{title}</legend>
                {options.map(([kind, label, Icon, desc]) => {
                    const selected = value.kinds.includes(kind)
                    const toggle = () => save(true, selected
                        ? value.kinds.filter(n => n !== kind)
                        : [...value.kinds, kind])
                    return <button type="button" key={kind} role="switch" aria-checked={on && selected}
                        aria-label={label} aria-describedby={'push-desc-'+kind} onClick={() => void toggle()}>
                        <Icon aria-hidden size={19}/>
                        <span>{label}<small id={'push-desc-'+kind}>{desc}</small></span>
                        <i aria-hidden/>
                    </button>
                })}
            </fieldset>)}
            <p className={styles.foot}><Info size={16} aria-hidden/>{on ? PUSH_COPY.importance : PUSH_COPY.off}</p>
        </div>}
        {error && !dismissed && !retryAndroid && <p role="alert">{error}</p>}
        {error === PUSH_COPY.loadError && <button type="button" disabled={saving} onClick={reload}>다시 확인하기</button>}
        {prompt && value && <Modal title="두리번 소식을 받을까요?" className={styles.prompt} close={() => setPrompt(false)}>
            <Image src="/duri/letter.webp" width={90} height={90} alt="" loading="eager" unoptimized/>
            <p>둘 다 픽한 곳이나 새로 열린 후기가 있으면 알려드려요. 받을 소식은 직접 고를 수 있어요.</p>
            <button type="button" className={journal.primary} onClick={() => {
                setPrompt(false)
                void save(true, value.kinds)
            }}>알림 켜기</button>
            <button type="button" onClick={() => setPrompt(false)}>나중에</button>
        </Modal>}
        {help && <Modal title="기기에서 알림 켜기" close={() => setHelp(false)}>
            {blocked ? <>
                <p>기기 설정 → 앱 → 두리번 → 알림에서 알림을 허용해 주세요.</p>
                <p>Chrome에서 열었다면 주소창 옆 사이트 정보 → 권한 → 알림을 확인해 주세요.</p>
                <button type="button" onClick={reload}>다시 확인하기</button>
            </> : <button type="button" className={journal.primary} onClick={() => {
                setHelp(false)
                if (!on) change()
            }}>{on ? '확인' : '알림 켜기'}</button>}
        </Modal>}
    </Modal>
}
