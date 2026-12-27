import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const site='http://127.0.0.1:'+(process.env.PORT || '3236')
const wk=process.argv.includes('--webkit')
const browser=await (wk ? webkit.launch() : chromium.launch({channel:'msedge'}))
try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
    const fonts=new Set()
    page.on('response',res=>{
        if(res.request().resourceType()==='font' && res.ok()) fonts.add(new URL(res.url()).pathname)
    })
    await page.goto(site+'/dev/v2-qa?screen=perf',{waitUntil:'domcontentloaded'})
    await page.getByRole('heading',{name:'전체 발자국 200',exact:true}).waitFor()
    await page.evaluate(()=>document.fonts.ready.then(()=>true))
    const all=[...fonts]
    assert.ok(all.some(name=>name.includes('ui.')), 'initial UI font')
    assert.ok(all.length<5, 'avoid loading all ranges')
    const sizes=await Promise.all(all.map(async name=>(await (await fetch(site+name)).arrayBuffer()).byteLength))
    assert.ok(sizes.reduce((a,b)=>a+b)<1000000)
    const extras=await page.evaluate(async()=>{
        const faces=await document.fonts.load('700 16px DuriExtended',String.fromCodePoint(0xd7a2))
        return faces.filter(face=>face.status==='loaded').length
    })
    assert.ok(extras>0, 'supplementary Hangul')
    for(const url of ['/start/seoul.webp','/auth/google.svg','/maps/ux17/sido-20260201.json']){
        const r=await fetch(site+url,{method:'HEAD'})
        assert.match(r.headers.get('cache-control'),/max-age=86400/)
    }
    for(const url of ['/api/photo','/push-sw.js']){
        const r=await fetch(site+url)
        assert.doesNotMatch(r.headers.get('cache-control')??'',/max-age=86400/)
    }
    console.log('PASS initial bytes',sizes,'extended Hangul',extras,'public cache/private exceptions')
} finally {await browser.close()}
