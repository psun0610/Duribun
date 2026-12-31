import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const base = 'http://127.0.0.1:' + (process.env.PORT || 3385) + '/dev/v2-qa?screen='
const widths = [320, 360, 390, 768, 1440]

async function measure(page, width, target) {
    await page.setViewportSize({ width, height: 844 })
    await target.waitFor()
    await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    assert.ok(await target.evaluate(el =>
        document.documentElement.scrollWidth <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1
    ), 'horizontal overflow at ' + width)
}

async function checkMenu(page) {
    await page.goto(base + 'push-migrate')
    await page.getByText('마이', { exact: true }).first().click()
    const row = page.getByRole('button', { name: '지도 설정' })
    for (const width of widths) {
        await measure(page, width, row)
        await row.scrollIntoViewIfNeeded()
        const box = await row.boundingBox()
        await page.mouse.move(box.x + 16, box.y + box.height / 2)
        await page.mouse.down()
        try {
            const actual = await row.evaluate(el => {
                const rect = el.getBoundingClientRect()
                return [
                    el.matches(':active'), getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)',
                    Math.round(el.firstElementChild.getBoundingClientRect().left - rect.left),
                    Math.round(rect.right - el.lastElementChild.getBoundingClientRect().right),
                ]
            })
            assert.deepEqual(actual, [true, true, 8, 8], 'pressed menu at ' + width)
        } finally {
            await page.mouse.move(0, 0)
            await page.mouse.up()
        }
    }
}

async function checkNotificationSpacing(page) {
    await page.goto(base + 'push-migrate')
    await page.getByText('마이', { exact:true }).first().click()
    await page.getByText('알림', { exact:true }).click()
    const last = page.getByRole('switch', { name:'기념일 알리기' })
    for (const width of widths) {
        await measure(page, width, last)
        const gaps = await last.evaluate(button => {
            const box = node => node.getBoundingClientRect()
            const foot = button.closest('fieldset').nextElementSibling
            return [button.previousElementSibling, button].map(row =>
                box(row === button ? foot : button).top - box(row.querySelector('small')).bottom)
        })
        assert.ok(gaps.every(gap => Math.abs(gap - 12) <= 1), JSON.stringify({ width, gaps }))
    }
}

async function checkReviews(page) {
    await page.goto(base + 'compare')
    const toggle = page.locator('summary').filter({ hasText: '항목별 별점 비교' })
    const tags = page.locator('details + small').filter({ hasText: '공통 태그' })
    const reviews=page.getByRole('region',{name:'후기',exact:true})
    await tags.waitFor()
    assert.equal(await reviews.locator('article small').filter({hasText:'#조용해요'}).count(),2)
    for (const width of widths) {
        await measure(page, width, toggle)
        for (const open of [false, true, false]) {
            if (await toggle.evaluate(el => el.parentElement.open) !== open) await toggle.press('Enter')
            assert.equal(await toggle.evaluate(el => el.parentElement.open), open)
            await page.waitForTimeout(260)
            const gap = await tags.evaluate(el =>
                el.getBoundingClientRect().top - el.previousElementSibling.getBoundingClientRect().bottom)
            assert.ok(Math.abs(gap - 12) <= 1, JSON.stringify({ width, open, gap }))
            if (open) {
                assert.ok(await page.getByRole('table').evaluate(table =>
                    [table, ...table.querySelectorAll('td,th')].every(el => el.scrollWidth <= el.clientWidth + 1)
                ), 'comparison text overflow at ' + width)
            }
        }
    }
}

async function checkWardrobe(page) {
    await page.goto(base + 'xp200-cat&wardrobe=1')
    const poses = page.getByRole('group', { name: '포즈' })
    const preview = page.getByRole('region', { name: '두리 모습' })
    const reactions = page.getByRole('group', { name: '쓰다듬기 반응' })
    await reactions.waitFor()
    assert.equal(await page.getByText('적용 중', { exact:true }).count(), 0)
    for (const width of [320, 360, 390, 768]) {
        await page.setViewportSize({ width, height:640 })
        const gaps = await preview.evaluate(stage => {
            const panel = stage.nextElementSibling
            const measureGap = () => panel.getBoundingClientRect().top - stage.getBoundingClientRect().bottom
            panel.scrollTop = 0
            const before = measureGap()
            panel.scrollTop = panel.scrollHeight
            const result = [before, measureGap(), panel.scrollTop > 0]
            panel.scrollTop = 0
            return result
        })
        const expected = width < 375 ? 12 : 16
        assert.deepEqual(gaps, [expected, expected, true], 'fixed preview gap at ' + width)
    }
    const saved = reactions.locator('button[aria-pressed=true]')
    const previous = await saved.innerText()
    await reactions.getByText('뒤돌아 씰룩').click()
    await reactions.getByText('미리보기').waitFor()
    assert.equal(await reactions.locator('button[aria-description]').innerText(), previous)
    await page.getByRole('button', { name:'원래대로' }).click()
    assert.equal(await saved.innerText(), previous)
    for (const width of widths) {
        await measure(page, width, poses)
        assert.ok(await poses.evaluate(group => [...group.children].every(el => {
            const range = document.createRange()
            range.selectNodeContents(el)
            const label = range.getBoundingClientRect()
            const box = el.getBoundingClientRect()
            return box.height >= 44 && label.left - box.left >= 7.5 && box.right - label.right >= 7.5
        })), 'pose inset at ' + width)
        const selected = poses.locator('button[aria-pressed=true]')
        await selected.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        assert.ok(await selected.evaluate(el => el.matches(':focus-visible') &&
            getComputedStyle(el).outlineStyle !== 'none'), 'pose keyboard focus at ' + width)
    }
}

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? { channel: 'msedge' } : {})
    try {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
        await page.route('**/api/tiles/**', route => route.fulfill({ status: 204 }))
        for (const check of [checkMenu, checkNotificationSpacing, checkReviews, checkWardrobe]) {
            await check(page)
            console.log('PASS', engine.name(), check.name, widths)
        }
    } finally {
        await browser.close()
    }
}
