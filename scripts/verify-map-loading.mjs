import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

// Synthetic journal and empty background tiles. Keep real WebGL, province
// outlines, camera controls and location-demand timing on the loopback server.
const wk=process.argv.includes('--webkit')
const port=process.env.PORT || '3236'
const url='http://127.0.0.1:'+port+'/dev/v2-qa?screen=perf-feed'
const browser=await (wk ? webkit.launch() : chromium.launch({channel:'msedge'}))
const visit={id:'0',kind:'visited',version:1,live:'loading',name:'가까운 자리',address:'',region:'서울',
    category:'restaurant',date:'2026-01-01',myRated:true,partnerRated:true,average:4.5}
const located={...visit,name:'가까운 자리',live:'found',longitude:126.914,latitude:37.5516,
    region:'서울',address:'서울 마포구'}

try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(15000)
    const errors=[],zooms=[]
    page.on('pageerror',error=>errors.push(error.message))
    const button=name=>page.getByRole('button',{name,exact:true})
    const home=page.getByRole('region',{name:'최근 방문'})
    const background=Promise.withResolvers()
    const position=Promise.withResolvers()
    let slow=false, areas=0
    await page.route('https://**',r=>r.abort())
    await page.route('**/api/journal/places',async route=>{
        const {ids}=route.request().postDataJSON()
        if (ids && slow) await position.promise
        const snapshot={ok:true,items:[visit],total:1,hasMore:false,counts:{candidate:0}}
        const result=ids ? {ok:true,items:[located]} : snapshot
        await route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify(result)+'\n{"ok":true}\n'})
    })
    await page.route('**/api/tiles/**',async route=>{
        zooms.push(Number(new URL(route.request().url()).pathname.split('/')[3]))
        await background.promise
        await route.fulfill({status:204})
    })
    await page.route('**/maps/ux17/sido-*.json',route=>{
        areas++
        return areas===1 ? route.fulfill({status:503}) : route.continue()
    })
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
    await button('가까운 자리 상세 보기').waitFor()
    await page.waitForTimeout(150)
    assert.ok(zooms.length>0 && zooms.every(z=>z>=13), 'Unexpected first tiles: '+zooms)
    assert.equal(areas,0,'Detailed map must not block on province data')
    background.resolve()
    await home.locator('[data-skeleton=map]').waitFor({state:'hidden'})
    await button('다시 시도').click()
    await button('다시 시도').waitFor({state:'hidden'})
    assert.equal(await button('전국 지도').count(),0)
    const canvas=home.locator('canvas.maplibregl-canvas')
    for (let step=0;step<6;step++) await canvas.press('Shift+Minus')
    await button('서울 지역 확대').waitFor()
    assert.ok(await home.locator('[data-atlas=region]').count()>1)
    await button('서울 지역 확대').click()
    await button('가까운 자리 상세 보기').waitFor()
    await button('지도').click()
    await button('대구 지역 확대').waitFor()
    assert.equal(areas,2,'The successful retry should be reused on the atlas tab')
    console.log('PASS local first tiles, deferred province data, retry and reuse')

    await button('홈').click()
    slow=true
    zooms.length=0
    await page.reload({waitUntil:'domcontentloaded'})
    await button('부산 지역 확대').waitFor()
    await home.locator('[data-skeleton=map]').waitFor({state:'hidden'})
    assert.ok(zooms.some(z=>z<7),'Slow location never fell back to the national map')
    await button('부산 지역 확대').click()
    await button('부산 지역 확대').waitFor({state:'hidden'})
    position.resolve()
    await button('최근 방문으로 돌아가기').waitFor()
    assert.equal(await button('가까운 자리 상세 보기').count(),0,'Late location overrode exploration')
    await button('최근 방문으로 돌아가기').click()
    await button('가까운 자리 상세 보기').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS slow position, national fallback, manual selection, recent return')
} finally {
    await browser.close()
}
