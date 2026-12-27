import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

// Local, synthetic identities and data only. No external lookups.
const wk=process.argv.includes('--webkit')
const browser=await (wk ? webkit.launch() : chromium.launch({channel:'msedge'}))
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const fetched=[]
    const rows=Array.from({length:200},(_,i)=>({
        id:String(i),kind:'visited',version:1,live:'loading',name:'장소',address:'미상',region:'미상',
        // Keep the API's latest-first order so virtual position 1 maps to ID 0.
        category:'restaurant',date:'2026-01-01',recordedAt:new Date(Date.UTC(2026,0,1,1,0,-i)).toISOString(),
        average:i<3 ? 5-i/2 : 3, myRating:4,partnerRating:4,myRated:true,partnerRated:true,
        thumbnail:'perf-'+i,
    }))
    const resolve=id=>({...rows[Number(id)],live:'found',name:'방문지 '+id,region:'서울',address:'서울 중구',
        longitude:126.95+Number(id)*0.0001,latitude:37.56})
    await page.route('**/api/journal/places',route=>{
        const {ids,kind,known}=route.request().postDataJSON()
        assert.equal(kind,'visited')
        const batch=ids ?? ['0','1','2'].filter(id=>!known.includes(id))
        assert.ok(batch.length<=20)
        fetched.push(...batch)
        const lines=ids ? [] : [{ok:true,items:rows,total:200,hasMore:false,counts:{candidate:0}}]
        lines.push({ok:true,items:batch.map(resolve)},{ok:true})
        return route.fulfill({contentType:'application/x-ndjson',body:lines.map(v=>JSON.stringify(v)+'\n').join('')})
    })
    await page.route('**/api/tiles/**',r=>r.fulfill({status:204}))
    await page.route('https://**',r=>r.abort())
    const home=page.locator('button[aria-label^="방문지 0,"]').first()
    const nav=name=>page.getByRole('navigation').getByRole('button',{name,exact:true})
    await page.goto('http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=perf-feed',
        {waitUntil:'domcontentloaded',timeout:90000})
    await home.waitFor({timeout:30000})
    await page.waitForTimeout(750)
    const initial=fetched.length
    assert.ok(initial>=3 && initial<=12, 'unexpected initial demand: '+initial)
    assert.ok(await page.locator('[data-virtual-list] [aria-posinset]').count()<25)
    await nav('마이').click()
    await nav('홈').click()
    await home.waitFor()
    await page.waitForTimeout(400)
    assert.equal(fetched.length,initial)
    await page.keyboard.press('End')
    await page.locator('button[aria-label^="방문지 199,"]').waitFor()
    const bottom=fetched.length
    assert.ok(bottom<40)
    await nav('지도').click()
    await page.getByText('위치를 확인하고 있어요.',{exact:true}).waitFor({state:'hidden'})
    await page.waitForTimeout(500)
    assert.equal(new Set(fetched).size,200)
    await nav('홈').click()
    await nav('지도').click()
    await page.waitForTimeout(400)
    assert.equal(fetched.length,200)
    assert.deepEqual(errors,[])
    console.log('PASS',wk?'WebKit':'Edge',{initial,bottom,map:fetched.length,repeated:0})
} finally {
    await browser.close()
}
