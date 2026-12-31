import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

// Measure visible text boxes and chip surfaces, not just the spacing between tap targets.
const safari = process.argv.includes('--webkit')
const browser = await (safari ? webkit.launch() : chromium.launch({ channel: 'msedge' }))
try {
    const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    await page.goto('http://127.0.0.1:' + (process.env.PORT || 3000) + '/dev/v2-qa?screen=push-migrate',
        { waitUntil: 'domcontentloaded', timeout: 90000 })
    const home = page.locator('[data-footprints="home"]')
    await home.locator('h1').waitFor()
    await page.locator('section[aria-label="우리 랭킹"] [aria-pressed=true]').waitFor()
    await home.locator('button[class*="listItem"]').first().waitFor()
    await page.locator('section[aria-label="우리 동네"] button').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 360, 365, 366, 390, 400, 414, 719, 720, 768, 871, 1024, 1440, 1920]) {
        await page.setViewportSize({ width, height: 950 })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const check = await home.evaluate(records => {
            // Match a three-digit total without changing the underlying journal.
            records.querySelector('h1 small').textContent = '104'
            const rank = document.querySelector('section[aria-label="우리 랭킹"]')
            const map = rank.parentElement.previousElementSibling.querySelector('section[aria-label]')
            const cover = map.firstElementChild
            const meta = cover.nextElementSibling
            const divider = parseFloat(getComputedStyle(rank, '::after').height)
            const box = node => node.getBoundingClientRect()
            const stop = box(meta.querySelector('button'))
            const title = box(rank.querySelector('b'))
            const chip = box(rank.querySelector('[aria-pressed=true] span'))
            const lead = box(rank.querySelector('[class*="window"]'))
            const heading = box(records.querySelector('h1'))
            const count = box(records.querySelector('h1 small'))
            const [segment,mode,sort] = records.firstElementChild.querySelectorAll('button')
            const label = sort.querySelector('span')
            const sortStart = box(label.offsetWidth ? label : sort.querySelector('svg')).left
            const photo = box(records.querySelector('button[class*="listItem"] > span'))
            return {
                fonts: [rank.querySelector('b'), records.querySelector('h1')].map(node=>{
                    const style = getComputedStyle(node)
                    return [style.fontSize, style.fontWeight, style.lineHeight, style.letterSpacing, style.color]
                }),
                overflow: document.documentElement.scrollWidth - innerWidth,
                touchHeight: Math.min(box(rank.firstElementChild).height, box(rank.querySelector('[aria-pressed=true]')).height,
                    box(records.firstElementChild).height),
                start: title.left - heading.left,
                controls: [...records.firstElementChild.querySelectorAll('button')].map(button=>[box(button).width,box(button).height]),
                header: [count.top + count.height/2 - heading.top - heading.height/2,
                    box(segment.querySelector('span')).left - count.right,
                    sortStart - box(mode.querySelector('svg')).right],
                gaps: [
                    stop.top - box(cover).bottom,
                    box(meta).bottom - stop.bottom + parseFloat(getComputedStyle(map).marginBottom),
                    title.top - box(rank).top - divider,
                    chip.top - title.bottom,
                    lead.top - chip.bottom,
                    heading.top - box(rank).bottom,
                    photo.top - heading.bottom,
                ],
            }
        })
        const context = JSON.stringify({ width, ...check })
        assert.ok(check.touchHeight >= 44 && check.overflow <= 1 && Math.abs(check.start) <= 1, context)
        assert.ok(check.controls.length >= 2 && check.controls.every(([w,h])=>w>=44 && h>=44),context)
        assert.deepEqual(check.fonts[0],check.fonts[1],context)
        assert.deepEqual(check.fonts[0].slice(0,3),[width<=365?'17px':'19px','800','24px'],context)
        assert.deepEqual(check.header, [0, 8, 14], context)
        const targets = [8, 8, 18, 18, 14, 18, 18]
        check.gaps.forEach((actual, i) => {
            if (i === 2 && width >= 720) return // Two columns have no divider above the ranking.
            assert.ok(Math.abs(actual - targets[i]) <= 1, context)
        })
    }
    console.log((safari ? 'WebKit' : 'Edge') + ' 홈 간격 14개 너비 통과')
} finally {
    await browser.close()
}
