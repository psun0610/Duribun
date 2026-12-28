export const todayKST = () => new Date(Date.now()+9*3600000).toISOString().slice(0,10)

export function validBirthday(day:string, today=todayKST()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day<'1900-01-01' || day>today) return false
    const date = new Date(day+'T00:00:00Z')
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===day
}

// Only use complete provider dates. Never infer the year from age or a partial date.
export function suppliedBirthday(input:Record<string,unknown>) {
    for (const source of [input, input.kakao_account, input.response]) {
        if (!source || typeof source!=='object') continue
        const data = source as Record<string,unknown>
        if (data.birthday_calendar_type==='LUNAR' || data.birthday_type==='LUNAR') continue
        const day = data.birthdate ?? data.birthday
        if (typeof day!=='string') continue
        const raw = day.replaceAll('-','')
        const full = raw.length===4 && typeof data.birthyear==='string' ? data.birthyear+raw : raw
        if (!/^\d{8}$/.test(full)) continue
        const value = full.slice(0,4)+'-'+full.slice(4,6)+'-'+full.slice(6)
        if (validBirthday(value)) return value
    }
    return ''
}
