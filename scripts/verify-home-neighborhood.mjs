import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

// The synthetic feed exercises the real journal demand queue. The server's
// separate provider-call budget is tested in placeStream.test.ts.
const origin='http://127.0.0.1:'+(process.env.PORT || 3897)
const wk=process.argv.includes('--webkit')
const browser=await (wk?webkit.launch():chromium.launch({channel:'msedge'}))
async function assertEventually(done) {
    for (let tick=0;tick<70 && !done();tick++) await new Promise(resolve=>setTimeout(resolve,100))
    assert.ok(done(),'Expected lookup batch did not arrive')
}
const records=Array.from({length:200},(_,index)=>{
    const id=String(index)
    const travel=index<9
    const area=travel?'부산':index<23?'대구':index<26?'경북':'제주'
    return {
        id,venueId:index===10?'9':id,version:1,kind:'visited',name:'방문 '+id,
        address:'',region:area,userRegionCode:area,userPlaceName:'방문 '+id,
        category:'restaurant',live:'loading',myRated:true,partnerRated:true,
        date:travel?'2026-05-31':index>=26?'2026-04-01':new Date(Date.UTC(2026,4,39-index)).toISOString().slice(0,10),
    }
})
const selected=['9','11','12','13','14']
const points=[128.75,128.59,128.595,128.599,128.85]
try {
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(15000)
    await page.route('https://**',r=>r.abort())
    await page.route('**/api/tiles/**',r=>r.fulfill({status:204}))
    let fail=false
    await page.route('**/api/journal/places',async route=>{
        const {ids,kind}=route.request().postDataJSON()
        if(ids) requests.push({ids,home:route.request().headers()['x-duribun-map']})
        const items=ids?ids.map(id=>({
            ...records[Number(id)], live:fail?'missing':'found',
            ...fail?{}:{latitude:35.865,longitude:points[selected.indexOf(id)] ?? 128.606+(Number(id)-15)*.002},
        })):kind==='visited'?records:[]
        const result={ok:true,items,total:items.length,counts:{candidate:0},hasMore:false}
        await route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify(result)+'\n{"ok":true}\n'})
    })
    const button=name=>page.getByRole('button',{name,exact:true})
    await page.goto(origin+'/dev/v2-qa?screen=perf-feed',{timeout:90000})
    const reset=button('우리 동네로 돌아가기')
    await reset.waitFor()
    const home=page.getByRole('region',{name:'우리 동네'})
    await home.locator('[data-skeleton=map]').waitFor({state:'hidden'})
    await home.locator('[data-lng="128.595"]').waitFor()
    assert.deepEqual(requests,[{ids:selected,home:'home'}])
    await reset.click()
    await button('지도').click()
    await page.locator('[data-footprints=map]').waitFor()
    await button('홈').click()
    await reset.waitFor()
    await page.waitForTimeout(450)
    assert.equal(requests.length,1)
    console.log('PASS 200 visits, 5 unique pins, neighborhood instead of recent trip, no refetch on tab change')
    const canvas=home.locator('canvas.maplibregl-canvas')
    await canvas.press('Minus')
    await home.locator('[data-lng="128.606"]').first().waitFor()
    const extra=['15','16','17','18','19','20','21','22']
    const fetched=()=>requests.flatMap(r=>r.ids)
    await assertEventually(()=>fetched().length>=selected.length+extra.length)
    assert.deepEqual(fetched(),[...selected,...extra])
    await reset.click()
    await page.waitForTimeout(500)
    await canvas.press('Minus')
    await page.waitForTimeout(850)
    assert.deepEqual(fetched(),[...selected,...extra])
    for (let step=0;step<3;step++) await canvas.press('Minus')
    await assertEventually(()=>fetched().includes('25'))
    await page.waitForTimeout(550)
    assert.deepEqual(fetched(),[...selected,...extra,'23','24','25'])
    assert.ok(requests.every(r=>r.home==='home' && r.ids.length<=5))
    console.log('PASS all Daegu pins, no duplicate on repeat zoom, then only Gyeongbuk')
    fail=true
    fail=true
    requests.length=0
    await page.reload({waitUntil:'domcontentloaded'})
    await button('부산 지역 확대').waitFor()
    await page.waitForTimeout(550)
    assert.deepEqual(requests,[{ids:selected,home:'home'}])
    assert.deepEqual(errors,[])
    console.log('PASS all five lookups missing, no cascade')
} finally {
    await browser.close()
}
