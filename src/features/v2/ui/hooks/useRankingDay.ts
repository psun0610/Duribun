import { useEffect, useState } from 'react'

import { dayInKorea } from '../utils/journal.utils'

export const useRankingDay = () => {
    const [today, setToday] = useState(dayInKorea)
    useEffect(() => {
        let timer: number
        const refresh = () => {
            const now = Date.now()
            const day = dayInKorea(now)
            setToday(day)
            const midnight = Date.parse(day + 'T00:00:00+09:00') + 86400000
            clearTimeout(timer)
            timer = window.setTimeout(refresh, midnight - now)
        }
        refresh()
        document.addEventListener('visibilitychange', refresh)
        return () => {
            clearTimeout(timer)
            document.removeEventListener('visibilitychange', refresh)
        }
    }, [])
    return today
}
