export const togetherDays = (startedOn: string, today: string) =>
    (Date.parse(today) - Date.parse(startedOn)) / 86400000 + 1

export const options = (length: number) => Array.from({length}, (_, index) => index + 1)

export const dateLimits = (year: number, month: number, today: string) => {
    const [y, m, d] = today.split('-').map(Number)
    const months = year === y ? m : 12
    const selected = Math.min(months, month)
    const last = new Date(today)
    last.setUTCFullYear(year, selected, 0)
    const days = year === y && selected === m ? d : last.getUTCDate()
    return {months, days, selected}
}

export const validDay = (year: number, month: number, day: number, today: string) => {
    const {selected, days} = dateLimits(year, month, today)
    return [String(year).padStart(4, '0'), ...[selected, Math.min(day, days)]
        .map(value => String(value).padStart(2, '0'))].join('-')
}
