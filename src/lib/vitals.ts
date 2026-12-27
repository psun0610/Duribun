export const names = ['LCP','INP','CLS','TTFB','FCP'] as const
export type Vitals = Partial<Record<typeof names[number],number>>

export function parseVitals(data:unknown): Vitals | undefined {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return
    const keys = Object.keys(data)
    if (!keys.length || keys.length>names.length) return
    const values:Vitals = {}
    for (const key of keys) {
        const metric = names.find(item => item===key)
        const value = Reflect.get(data,key)
        if (!metric || !Number.isFinite(value) || value<0 || value>(metric==='CLS'?100:300000)) return
        values[metric] = metric==='CLS' ? Math.round(value*1000)/1000 : Math.round(value)
    }
    return values
}
