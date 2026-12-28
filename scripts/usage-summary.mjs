// Count only known fields. Never print URLs, query text or unrelated log lines.
import {createInterface} from 'node:readline'

const totals = new Map(['keyword','address','photo','thumbnail','storage'].map(kind=>[kind,{count:0,bytes:0}]))
for await (const line of createInterface({input:process.stdin})) {
    let text = line
    try { text = JSON.parse(line)?.message ?? line } catch { /* plain text */ }
    if (typeof text !== 'string') continue
    for (const [,body] of text.matchAll(/journal-usage-v1 (\{[^}]+\})/g)) {
        try {
            const {kind,bytes} = JSON.parse(body)
            const row = totals.get(kind)
            if (!row || !Number.isSafeInteger(bytes) || bytes < 0) continue
            row.count++
            row.bytes += bytes
        } catch { /* truncated entry */ }
    }
}
console.log(JSON.stringify(Object.fromEntries(totals)))
