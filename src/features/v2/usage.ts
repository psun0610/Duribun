// Server-side counters only. Never pass identifiers, request URLs or search text.
export function recordUsage(kind:'keyword'|'address'|'photo'|'thumbnail'|'storage', bytes = 0) {
    if (process.env.DURIBUN_USAGE_METRICS !== '1') return
    console.info('journal-usage-v1 '+JSON.stringify({kind,bytes}))
}
