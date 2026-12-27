// Pipe plain function log lines or Vercel JSONL into stdin. Never echo raw logs.
import {createInterface} from 'node:readline'

const samples = new Map(['TTFB','FCP','LCP','INP','CLS'].map(name=>[name,[]]))
for await (const line of createInterface({input:process.stdin})) {
    let text = line
    try { text = JSON.parse(line)?.message ?? line } catch { /* plain text */ }
    if (typeof text!=='string') continue
    const body = text.match(/journal-vitals-v1 (\{[^}]+\})/)?.[1]
    if (!body) continue
    try {
        const row=JSON.parse(body)
        for(const [name,values] of samples) if(Number.isFinite(row[name])) values.push(row[name])
    } catch { /* truncated output */ }
}
for (const [name,values] of samples) {
    values.sort((a,b)=>a-b)
    const p75 = values[Math.ceil(values.length*0.75)-1]
    console.log(name, 'n='+values.length, 'p75='+(p75===undefined?'—':p75+(name==='CLS'?'':'ms')))
}
