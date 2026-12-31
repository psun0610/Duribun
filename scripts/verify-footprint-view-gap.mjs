import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const engine = process.argv.includes('--webkit') ? webkit : chromium
const browser = await engine.launch(engine === chromium ? {channel:'msedge'} : {})
try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const base = 'http://127.0.0.1:'+(process.env.PORT || 3915)+'/dev/v2-qa?screen='
    await page.goto(base+'home')
    const section = page.locator('[data-footprints=home]')
    const view = section.locator('button[data-view]')
    const dialog = page.getByRole('dialog',{name:'보기',exact:true})
    await view.tap()
    await dialog.getByRole('button',{name:'장소별',exact:true}).tap()
    await dialog.waitFor({state:'hidden'})
    for(const width of [320,390,768]){
        await page.setViewportSize({width,height:844})
        await view.scrollIntoViewIfNeeded()
        await section.locator(':scope > :is(div,ol) button').first().waitFor()
        const measure = () => section.evaluate(el=>{
            const header = el.querySelector('header').getBoundingClientRect()
            const row = el.querySelector(':scope > :is(div,ol) button')
            return row.firstElementChild.getBoundingClientRect().top-header.bottom
        })
        const before = await measure()
        await view.tap()
        await dialog.waitFor()
        assert.equal(await measure(),before,'opening sheet shifted the first thumbnail at '+width)
        await page.mouse.click(130,95)
        await dialog.waitFor({state:'hidden'})
        assert.equal(await measure(),before,'closing sheet shifted the first thumbnail at '+width)
        console.log('PASS',engine.name(),width,before)
    }
} finally {await browser.close()}
