// Accept only known push services. User-controlled URLs must never reach a generic HTTP client.
export function approvedEndpoint(value: unknown): value is string {
    if (typeof value !== 'string' || value.length > 2048) return false
    try {
        const url = new URL(value)
        if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash ||
            url.href !== value || url.pathname.length < 2) return false
        if (url.hostname === 'fcm.googleapis.com') return /^\/(fcm\/send|wp)\//.test(url.pathname)
        return url.hostname === 'updates.push.services.mozilla.com' ||
            url.hostname === 'web.push.apple.com' ||
            url.hostname.endsWith('.notify.windows.com') ||
            url.hostname.endsWith('.push.services.mozilla.com')
    } catch { return false }
}

export type Notice = {kind: number; count: number; anniversary: number | null; anniversaryToday?: boolean}

export function pushMessage({kind, anniversary, anniversaryToday}: Notice): string | undefined {
    switch (kind) {
        case 1: return '둘 다 가고 싶은 곳이 생겼어요.'
        case 2: return '상대가 후기를 남겼어요.'
        case 3: return '두 사람의 후기가 열렸어요.'

        case 6: {
            if (anniversary == null || anniversary < 0 || !Number.isInteger(anniversary)) return
            const milestone = anniversary === 0 ? '100일' : anniversary + '주년'
            return anniversaryToday ? '오늘은 우리의 ' + milestone + '이에요!' : '내일은 우리의 ' + milestone + '이에요.'
        }
        case 7: return '두리번에서 연결 상태를 확인해 주세요.'
    }
}

export function displayNotice(notice: Notice) {
    const message = pushMessage(notice)
    if (!message) return {}
    return notice.kind === 6 ? {title:'기념일 알리기', message} : {message}
}
