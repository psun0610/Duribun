import { useEffect, useRef, useState } from 'react'
import type { Result } from '../../types'
import type { Session } from '../types/ui.types'
import { keyword, scopedResults, type PlaceEntry } from '../utils/registrationSteps'
import { message, unavailable } from '../utils/journal.utils'

// Keep only this form's active results. Editing the identity invalidates every page.
export function useRegistrationSearch({api,check}:Session) {
    const [result,setResult] = useState<Result>()
    const [error,setError] = useState('')
    const [loading,setLoading] = useState(false)
    const generation = useRef(0)
    const active = useRef(false)
    const term = useRef('')
    const scroll = useRef(0)

    useEffect(() => () => { generation.current++ }, [])

    const clear = () => {
        generation.current++
        active.current = false
        term.current = ''
        scroll.current = 0
        setLoading(false)
        setError('')
        setResult(undefined)
    }

    const search = async (entry:PlaceEntry, next = false) => {
        const query = keyword(entry)
        if (term.current !== query) clear()
        else if (active.current || !next && result && !error) return
        active.current = true
        const current = ++generation.current
        term.current = query
        setLoading(true)
        setError('')
        let data = next ? result : undefined
        let page = data?.nextPage ?? 1
        const count = data?.hits?.length ?? 0
        for (;;) {
            const response = await api.search(query,page).catch(unavailable)
            if (current !== generation.current) return
            if (!check(response).ok) {
                setError(message(response))
                break
            }
            data = scopedResults(data,response,entry.region)
            setResult(data)
            if (!data.nextPage || data.nextPage <= page || (data.hits?.length ?? 0) > count) break
            page = data.nextPage
        }
        active.current = false
        setLoading(false)
    }

    return { result, error, loading, search, clear, scroll }
}
