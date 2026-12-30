import type { Input, Place, Result } from '../../types'
import type { Api, Session } from '../types/ui.types'
import { errors } from '../const/journal.const'

export const dayInKorea = (time = Date.now()) =>
    new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)

export const localTime = (iso?: string | null) => iso
    ? new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false,
        dateStyle: 'long', timeStyle: 'medium' }) : '확인 중'

export const message = (result: Result) => errors[result.error ?? ''] ?? errors.unavailable
export const unavailable = (): Result => ({ ok: false, error: 'unavailable' })

export const reviewStatus = (place: Pick<Place, 'myRated' | 'partnerRated'>) => place.myRated
    ? place.partnerRated ? '둘 다 썼어요' : '상대 기다리는 중'
    : place.partnerRated ? '내 차례예요' : '아직 안 썼어요'

export const actionData = (input: Input, file?: File) => {
    const data = new FormData()
    Object.entries(input).forEach(([key, val]) => {
        if (val != null) data.set(key, String(val))
    })
    if (file) data.set('file', file)
    return data
}

// Only repeat an unresolved write with the same key. Never turn an ambiguous
// response into a second upload or a second record.
export const sendChange = async (
    api: Api, action: Parameters<Session['save']>[0], input: Input,
    requestId: string, file?: File, unresolved = false
): Promise<Result> => {
    const receipt = async () => {
        const response = await api.run('receipt', { requestId }).catch(unavailable)
        return response.ok ? response.result : response.error === 'unavailable'
            ? { ok: false, error: 'unknown' } : response
    }
    if (unresolved) {
        const previous = await receipt()
        if (previous) return previous
    }
    const payload = { ...input, requestId }
    const result = await (action === 'upload'
        ? api[action](actionData(payload, file))
        : api.run(action, payload)).catch(unavailable)
    if (result.ok || result.error !== 'unavailable') return result
    return await receipt() ?? { ok: false, error: 'unknown' }
}

export const formatDay = (day?:string | null) => {
    if (!day) return '날짜 미상'
    const [year, month, date] = day.split('-')
    return year + '년 ' + Number(month) + '월 ' + Number(date) + '일'
}

export function formatVisitDay(day?:string|null, today=dayInKorea()){
    const full=formatDay(day)
    return day && day.slice(0,4)===today.slice(0,4) ? full.replace(/^\d{4}년 /,'') : full
}
