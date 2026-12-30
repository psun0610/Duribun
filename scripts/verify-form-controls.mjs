import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { chooseOption } from './choose-option.mjs'

const base = 'http://127.0.0.1:' + (process.env.PORT || 3897)
const capture = process.env.CONTROL_SHOTS
const widths = [320, 360, 390, 768, 1024, 1440, 1920]
const style = node => {
    const css = getComputedStyle(node)
    return [css.borderTopWidth, css.borderTopColor, css.borderRadius, css.fontSize,
        css.outlineWidth, Math.round(node.getBoundingClientRect().height)]
}

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? {channel: 'msedge'} : {})
    try {
        const page = await browser.newPage({ viewport: {width: 390, height: 844}, reducedMotion: 'reduce' })
        const errors = []
        page.on('pageerror', error => errors.push([page.url(), page.viewportSize()?.width, error.message]))
        await page.route('**/*', route => {
            const url = new URL(route.request().url())
            if (url.origin !== base) return route.abort()
            if (url.pathname.startsWith('/api/')) return route.fulfill({status: 204})
            return route.continue()
        })
        const button = name => page.getByRole('button', {name, exact: true})
        const open = async path => {
            await page.setViewportSize({width:390, height:844})
            await page.goto(base + path, {timeout: 60000})
        }
        const inspect = async (name, locator, height = 48) => {
            await locator.waitFor()
            await page.evaluate(() => document.fonts.ready)
            for (const width of widths) {
                await page.setViewportSize({width, height:844})
                await locator.focus()
                await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
                assert.ok(await locator.evaluate(el => el === document.activeElement), name + ' focus at ' + width)
                const actual = await locator.evaluate(style)
                assert.deepEqual(actual.slice(0,5), ['1px','rgb(144, 147, 153)','14px','16px','2px'], name + ' at ' + width + ': ' + actual)
                assert.ok(height ? actual[5] === height : actual[5] >= 48, name + ' height ' + actual[5])
                assert.ok(await locator.evaluate(el => {
                    const b = el.getBoundingClientRect()
                    return b.left >= -1 && b.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1
                }), name + ' overflow at ' + width)
                if (capture && width === 390) {
                    await mkdir(capture, {recursive:true})
                    await page.screenshot({path: capture + '/' + engine.name() + '-' + name + '.png'})
                }
            }
            console.log('PASS', engine.name(), name, widths.join(','))
        }
        await open('/couple/qa')
        const create = button('커플 코드 만들기')
        const join = button('받은 코드 입력하기')
        await join.waitFor()
        for (const control of [create, join]) {
            const geometry = await control.evaluate(el => {
                const css = getComputedStyle(el)
                return [css.gap, css.borderRadius, css.minHeight, css.padding]
            })
            assert.deepEqual(geometry, ['8px','14px','52px','12px 16px'])
        }
        await join.click()
        const code = page.locator('#invite-field')
        await code.fill('ABC')
        assert.equal(await page.locator('form:has(#invite-field) button[type=submit]').isDisabled(), true)
        await code.fill('ABC234')
        assert.equal(await page.locator('form:has(#invite-field) button[type=submit]').isEnabled(), true)
        await open('/couple/qa?screen=profile')
        // Profile setup focuses its heading on mount. Wait for hydration first.
        await page.locator('h1:focus').waitFor()
        await inspect('nickname', page.locator('#nickname'))
        await open('/dev/v2-qa?screen=add')
        await button('다녀온 곳 기록').click()
        const region = page.getByRole('combobox', {name:'지역', exact:true})
        await inspect('register-region',region)
        await chooseOption(region,'대구')
        const box = page.getByRole('textbox', {name:'장소명', exact:true})
        await inspect('search',box)
        const search = button('주소 검색하기')
        assert.equal(await search.getAttribute('type'),'submit')
        assert.ok(await search.isDisabled())
        await box.fill('골목 식당')
        assert.ok(await search.isEnabled())
        await button('주소 직접 입력').click()
        const address = page.getByRole('textbox', {name:'주소', exact:true})
        await inspect('address',address)
        await address.fill('대구 중구 동성로 12')
        const confirm = page.getByRole('checkbox', {name:'입력한 주소를 확인했어요'})
        assert.equal((await confirm.evaluate(style))[0],'2px')
        const next = button('방문 정보 입력하기')
        assert.ok(await next.isDisabled())
        await confirm.check()
        await next.click()
        const date = page.getByLabel('방문 날짜', {exact:true})
        await inspect('visit', date)
        const unknown = page.getByRole('checkbox', {name:'날짜 모름'})
        const before = await date.inputValue()
        assert.equal((await unknown.evaluate(style))[0], '2px')
        await unknown.check()
        assert.ok(await date.isDisabled())
        await unknown.uncheck()
        assert.equal(await date.inputValue(),before)
        assert.ok(await date.isEnabled())
        await page.waitForFunction(()=>history.state?.journalDialog===4)
        await page.waitForTimeout(260)
        await open('/dev/v2-qa?screen=wish')
        await button('필터').click()
        const select = page.getByRole('combobox').last()
        await inspect('select', select)
        await chooseOption(select,'음식점','restaurant')
        await select.click()
        const list = page.getByRole('listbox')
        await list.getByRole('option',{name:'음식점',exact:true,selected:true}).waitFor()
        await page.keyboard.press('Escape')
        await list.waitFor({state:'hidden'})
        assert.equal(await select.getAttribute('data-value'),'restaurant')
        await page.waitForFunction(()=>!history.state?.journalDialog || document.querySelector('dialog[open]'))
        await open('/dev/v2-qa?screen=write')
        await inspect('review',page.locator('dialog[open] textarea:enabled'),0)
        assert.deepEqual(errors,[])
    } finally {
        await browser.close()
    }
}
