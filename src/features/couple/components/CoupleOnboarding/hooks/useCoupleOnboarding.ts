import { useCallback, useEffect, useRef, useState } from 'react'

import { inviteValue, resolveMembership } from '@/features/couple/connect'
import { runV2 } from '@/features/v2/actions'
import type { Result } from '@/features/v2/types'
import type { Mode } from '../types/coupleOnboarding.types'
import { COPY, ERROR } from '../const/coupleOnboarding.const'
import { useMembershipUpdates } from './useMembershipUpdates'

export const useCoupleOnboarding = (initial: Result, run = runV2) => {
    const [state, setState] = useState(initial)
    const [mode, setMode] = useState<Mode>(initial.status === 'waiting' || initial.status === 'active' ? initial.status : 'select')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [uncertain, setUncertain] = useState(false)
    const [joined, setJoined] = useState<string>()
    const inFlight = useRef(false)
    const manual = useRef(0)
    const title = useRef<HTMLHeadingElement>(null)

    const navigate = (target: Mode) => {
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

    const handleSave = (value: string) => {
        if (mode !== 'join' && mode !== 'create') return
        const normalized = inviteValue(mode, value)
        if (!normalized) return setError(mode === 'join' ? ERROR.invalid : ERROR.name)
        void sync(mode, normalized)
    }

    return {
        mode, state, busy, title, error, notice, uncertain, navigate, handleSave,
        create: () => void sync('create'),
        clearError: () => setError(''),
        refresh: () => void sync(),
        cancel: (after: Mode) => void sync('cancelInvite', '', after),
    }
}
