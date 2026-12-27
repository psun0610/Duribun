import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const base='http://127.0.0.1:'+(process.env.PORT || 3176)+'/dev/v2-qa?screen=care'
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    await page.route('**/_next/static/chunks/**',async route=>{
        if (/(WardrobePage|CareRoom|Account|Ranking|DatePick|Register|Notebook|PairJourney|Detail)_tsx/.test(route.request().url()))
            await new Promise(resolve=>setTimeout(resolve,1100))
        await route.continue()
    })
    const click=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first().click()
    const check=async(name,variant)=>{
        await click(name)
        const shape=page.locator('[data-skeleton="'+variant+'"]:visible').first()
        await shape.waitFor({timeout:5000})
        const bounds=await shape.boundingBox()
        assert.ok(bounds.width>0 && bounds.height>0,variant)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),variant)
        await shape.waitFor({state:'hidden'})
        console.log('PASS',variant)
    }
    await page.goto(base)
    await check('마이','account')
    await check(/옷장/,'wardrobe')
    await page.goBack()
    await check('데이트 픽','datePick')
    await click('홈')
    await check(/우리 랭킹/,'ranking')
    await page.goBack()
    await check(/^소담, 서울/,'detail')
    await page.goBack()
    await page.locator('dialog[open]').first().waitFor({state:'hidden'})
    await check(/모찌 돌보기/,'room')
    await page.goto(base+'&room=1')
    await page.getByRole('button',{name:'옷장'}).waitFor()
    assert.deepEqual(errors,[])
} finally {
    await browser.close()
}
