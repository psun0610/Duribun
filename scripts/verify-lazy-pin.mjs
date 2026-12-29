import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const origin='http://127.0.0.1:'+Number(process.env.PORT||3912)
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        return url.origin===origin && !url.pathname.startsWith('/api/')?route.continue():route.fulfill({status:204})
    })
    await page.addInitScript(()=>{
        window.lookups=[]
        window.addEventListener('qa-location',e=>window.lookups.push(e.detail))
    })
    await page.goto(origin+'/dev/v2-qa?screen=detail&lazyPin=1',{timeout:90000})
    const sheet=page.getByRole('dialog',{name:'장소 상세'})
    const calls=()=>page.evaluate(()=>window.lookups.filter(x=>x.requested).map(x=>x.id))
    await sheet.getByText('우리 식당',{exact:true}).waitFor()
    assert.deepEqual(await calls(),[])
    const toggle=sheet.getByRole('button',{name:'지도',exact:true})
    await toggle.click()
    await sheet.getByText('위치를 확인할 수 없어요.').waitFor()
    assert.deepEqual(await calls(),['0'])
    await sheet.getByRole('button',{name:'다시 시도',exact:true}).click()
    await sheet.locator('[aria-label$="위치 지도"]').waitFor()
    await toggle.click()
    assert.deepEqual(await calls(),['0','0'])
    assert.equal(await sheet.getByText('우리 식당',{exact:true}).isVisible(),true)
    console.log('PASS detail 0, map 1, retry 1, close 0. Same ID and title.')
} finally {await browser.close()}
