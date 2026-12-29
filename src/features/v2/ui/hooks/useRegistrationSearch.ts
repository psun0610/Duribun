import { useEffect, useRef, useState } from 'react'
import type { Result } from '../../types'
import type { Session } from '../types/ui.types'
import { keyword, type PlaceEntry } from '../utils/registrationSteps'
import { appendPlaces } from '../utils/registration.utils'
import { message, unavailable } from '../utils/journal.utils'

// Keep only this form's active results. Editing the identity invalidates every page.
export function useRegistrationSearch({api,check}:Session) {
    const [result,setResult] = useState<Result>()
    const [error,setError] = useState('')
    const [loading,setLoading] = useState(false)
    const generation = useRef(0)
    const active = useRef(false)
    const [query,setQuery] = useState('')
    const [draft,setDraft] = useState('')
    const scroll = useRef(0)

    useEffect(() => () => { generation.current++ }, [])

    const clear = () => {
        generation.current++
        active.current = false
        setQuery('')
        setDraft('')
        scroll.current = 0
        setLoading(false)
        setError('')
        setResult(undefined)
    }

    const request = async (term:string, next:boolean) => {
        if (!term || term.length>80) return
        if (term===query && (active.current || !next && result && !error)) return
        if (!next) {
            scroll.current=0
            setResult(undefined)
            setQuery(term)
            setDraft(term)
        }
        active.current = true
        const current = ++generation.current
        setLoading(true)
        setError('')
        let data = next ? result : undefined
        let page = data?.nextPage ?? 1
        const count = data?.hits?.length ?? 0
        for (;;) {
            const response = await api.search(term,page).catch(unavailable)
            if (current !== generation.current) return
            if (!check(response).ok) {
                setError(message(response))
                break
            }
            data = appendPlaces(data,response)
            setResult(data)
            if (!data.nextPage || data.nextPage <= page || (data.hits?.length ?? 0) > count) break
            page = data.nextPage
        }
        active.current = false
        setLoading(false)
    }

    const search = (entry:PlaceEntry, value=keyword(entry)) => request(value.trim(),false)
    const more = () => {
        if (draft.trim()===query && (error || result?.nextPage)) return request(query,true)
    }
    return { result, error, loading, search, more, clear, scroll, query, draft, setDraft }
}
