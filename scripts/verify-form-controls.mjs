import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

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
        const create = button('초대 코드 만들기')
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
        const box = page.getByRole('searchbox')
        await inspect('search',box)
        assert.equal(await button('검색').getAttribute('type'), 'submit')
        await button('장소 직접 등록하기').click()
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
        await open('/dev/v2-qa?screen=wish')
        await button('필터').click()
        const select = page.getByRole('combobox').last()
        await inspect('select', select)
        const value = await select.selectOption({index:1})
        assert.equal(await select.inputValue(), value[0])
        await open('/dev/v2-qa?screen=write')
        await inspect('review',page.locator('textarea'),0)
        assert.deepEqual(errors,[])
    } finally {
        await browser.close()
    }
}
