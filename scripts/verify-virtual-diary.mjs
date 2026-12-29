import assert from 'node:assert/strict'
import {chromium, webkit} from 'playwright'

const base = 'http://127.0.0.1:' + (process.env.PORT || 3909)
for (const engine of [webkit,chromium]) {
    const browser = await engine.launch(engine === chromium ? {channel:'msedge'} : {})
    try {
        const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce', hasTouch:true})
        const errors = []
        page.on('pageerror',error=>errors.push(error.message))
        await page.route('**/*',route=>{
            const url = new URL(route.request().url())
            if (url.origin !== base || url.pathname.startsWith('/api/')) return route.fulfill({status:204})
            return route.continue()
        })
        await page.goto(base+'/dev/v2-qa?screen=perf',{timeout:60000})
        const home = page.locator('[data-footprints=home]')
        const list = home.locator('[data-virtual-list]')
        const button = name=>page.getByRole('button',{name,exact:true})
        const first = list.locator('[aria-posinset="1"][aria-setsize="200"]')
        const last = list.locator('[aria-posinset="200"]')
        const settle = async () => {
            await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
            assert.equal(await list.evaluate(el=>el.style.minHeight),'')
            assert.ok(await list.locator('[aria-posinset]').count()<50)
        }
        await first.waitFor()
        await page.mouse.move(155,685)
        for (let n=0;n<6;n++) {
            await page.mouse.wheel(0,650)
            await page.waitForTimeout(250)
        }
        await settle()
        const scrolled = await page.evaluate(()=>window.scrollY)
        assert.ok(scrolled>2600, 'WebKit must continue past the first row swap, scrollY='+scrolled)
        assert.equal(await first.count(),0)
        for (const mode of ['날짜별','장소별','갤러리']) {
            await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
            await first.waitFor()
            await button(mode).click()
            await first.waitFor()
            await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
            await last.waitFor({timeout:6000})
            await settle()
            assert.ok(await page.evaluate(()=>scrollY>8000))
        }
        await page.setViewportSize({width:844,height:390})
        await page.setViewportSize({width:390,height:844})
        await settle()
        await button('장소 검색').click()
        await page.locator('#visit-search').fill('테스트 장소 200')
        await home.getByText('테스트 장소 200',{exact:true}).waitFor()
        await list.waitFor({state:'detached'})
        assert.ok(await home.evaluate(el=>el.clientHeight<2*innerHeight))
        await button('장소 검색').click()
        await list.waitFor()
        await settle()
        assert.deepEqual(errors,[])
        console.log('PASS',engine.name(),{scrolled,days:200,places:200,photos:200,filtered:1})
    } finally {
        await browser.close()
    }
}
