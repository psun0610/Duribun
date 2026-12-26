import { useState } from 'react'
import { Cookie } from 'lucide-react'
import type { Session } from './types/ui.types'
import s from './GrowthSnack.module.scss'

export function GrowthSnack({session}:{session:Session}) {
    const {state,busy,save} = session
    const [status,setStatus] = useState('')
    const {growth,coupleId} = state
    if (!growth?.snack && !status) return null
    const feed = async () => {
        if (busy || !growth?.snack) return
        const result = await save('snack',{coupleId,revision:growth.revision})
        setStatus(result.ok ? '간식을 먹었어요! +2 XP' :
            result.error === 'conflict' ? '간식 상태가 바뀌었어요.' : '잠시 후 다시 시도해 주세요.')
    }
    return <div className={s.snack}>
        {growth?.snack && <button type="button" disabled={busy} onClick={feed}>
            <Cookie size={21} aria-hidden/>간식 주기 <strong>+2 XP</strong>
        </button>}
        {status && <button type="button" onClick={()=>setStatus('')}><span role="status">{status}</span>닫기</button>}
    </div>
}
