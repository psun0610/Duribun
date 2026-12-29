import { useCallback, useEffect, useRef, useState } from 'react'

import { previewInvitation } from '@/features/couple/previewInvitation'
import { clearInvite, pendingInvite } from '@/features/couple/invitationLink'
import { inviteValue, resolveMembership } from '@/features/couple/connect'
import { runV2 } from '@/features/v2/actions'
import type { Result } from '@/features/v2/types'
import type { Mode } from '../types/coupleOnboarding.types'
import { COPY, ERROR } from '../const/coupleOnboarding.const'
import { useMembershipUpdates } from './useMembershipUpdates'

export const useCoupleOnboarding = (initial: Result, run = runV2, preview = previewInvitation) => {
    const [state, setState] = useState(initial)
    const [mode, setMode] = useState<Mode>(initial.status === 'waiting' || initial.status === 'active' ? initial.status : 'select')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [uncertain, setUncertain] = useState(false)
    const [joined, setJoined] = useState<string>()
    const [incoming,setIncoming]=useState<{sender:string;code:string}>()
    const inFlight = useRef(false)
    const manual = useRef(0)
    const title = useRef<HTMLHeadingElement>(null)

    const navigate = (target: Mode) => {
        setIncoming(undefined)
        setError('')
        setNotice('')
        setMode(target)
    }
    useEffect(() => { title.current?.focus() }, [mode])

    useMembershipUpdates({
        state, joined, manual, inFlight, enabled: run === runV2,
        apply: latest => {
            setState(latest)
            setUncertain(false)
            setError('')
            if (latest.status === 'active') {
                setMode('active')
                setNotice(mode === 'cancel' ? COPY.connected : '')
            } else if (latest.status === 'none') {
                navigate('select')
            } else if (mode !== 'cancel') {
                setMode('waiting')
            }
        },
    })

    const sync = useCallback(async (action?: 'create' | 'join' | 'cancelInvite', value = '', after: Mode = 'select') => {
        if (inFlight.current) return
        manual.current++
        inFlight.current = true
        setBusy(true)
        setError('')
        setNotice('')
        try {
            const payload = action === 'join' ? { code: value } : action === 'create' ? {} : { coupleId: state.coupleId }
            const { change, latest, joined } = await resolveMembership(run, action, payload)
            if (latest.error === 'unauthorized') return window.location.replace('/login')
            if (latest.error === 'forbidden') return window.location.replace('/profile/setup')
            if (!latest.ok || !latest.status) throw new Error()
            if (latest.status === 'locked' || latest.status === 'deleting') return window.location.replace('/app')
            if (latest.self?.id !== state.self?.id) return window.location.reload()
            setUncertain(false)
            if (joined || latest.status !== 'active') setJoined(joined)
            setState(latest)
            if (latest.status === 'active') {
                setMode('active')
                if (mode === 'cancel') setNotice(COPY.connected)
            } else if (latest.status === 'waiting') {
                setMode('waiting')
                if (action === 'cancelInvite') setError(ERROR.unavailable)
                else if (change?.error === 'self_code' || change?.error === 'already_member') setError(ERROR[change.error])
                else if (!action) setNotice(COPY.stillWaiting)
            } else if (mode === 'cancel' || mode === 'waiting' || mode === 'active') {
                setMode(after)
            } else if (change) {
                setError(ERROR[change.error || 'unavailable'] || ERROR.unavailable)
            }
        } catch {
            setUncertain(true)
            setError(ERROR.unavailable)
        } finally {
            inFlight.current = false
            setBusy(false)
        }
    }, [state.coupleId, state.self, mode, run])

    const checkInvite=useCallback(async(code:string)=>{
        if(inFlight.current) return
        inFlight.current=true
        setBusy(true)
        setError('')
        try{
            const response=await preview(code)
            if('sender' in response && response.sender) setIncoming({sender:response.sender,code})
            else setError(ERROR[('error' in response && response.error)||'not_found']||ERROR.unavailable)
        }catch{
            setError(ERROR.unavailable)
        }finally{
            setBusy(false)
            inFlight.current=false
        }
    },[preview])
    useEffect(()=>{
        const frame=requestAnimationFrame(()=>{
            const code=pendingInvite()
            if(!code) return
            clearInvite()
            if(initial.status!=='none') {setNotice('이미 연결된 커플이나 진행 중인 초대가 있어요.');return}
            setMode('join')
            void checkInvite(code)
        })
        return ()=>cancelAnimationFrame(frame)
    },[initial.status,checkInvite])
    const accept=()=>{
        if(!incoming || inFlight.current) return
        setIncoming(undefined)
        void sync('join',incoming.code)
    }
    const handleSave = (value: string) => {
        if (mode !== 'join' && mode !== 'create') return
        const normalized = inviteValue(mode, value)
        if (!normalized) return setError(mode === 'join' ? ERROR.invalid : ERROR.name)
        if (mode==='join') void checkInvite(normalized)
        else void sync(mode, normalized)
    }

    return {
        mode, state, busy, title, error, notice, uncertain, navigate, handleSave, incoming, accept,
        create: () => void sync('create'),
        clearError: () => setError(''),
        refresh: () => void sync(),
        cancel: (after: Mode) => void sync('cancelInvite', '', after),
    }
}
