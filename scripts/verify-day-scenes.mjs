import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium, webkit} from 'playwright'

const base = 'http://127.0.0.1:' + (process.env.PORT || 3909)
const output = process.env.DAY_SCENE_SHOTS
const widths = [320, 360, 390, 768, 1024, 1440, 1920]
if (output) await mkdir(output, {recursive:true})

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? {channel:'msedge'} : {})
    const name = engine === chromium ? 'edge' : 'webkit'
    try {
        const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'})
        const errors = []
        page.on('pageerror', error => errors.push(error.message))
        await page.route('**/*', route => {
            const url = new URL(route.request().url())
            if (url.origin !== base || url.pathname.startsWith('/api/')) return route.fulfill({status:204})
            return route.continue()
        })
        const home = page.locator('[data-footprints=home]')
        const button = label => page.getByRole('button',{name:label,exact:true})
        const scene = key => home.locator('[data-scene=' + key + ']').first()
        const card = scene('meal').locator('..')
        const original = home.locator('[data-count="3"]').first()
        const open = async (query) => {
            await page.goto(base + '/dev/v2-qa?screen=' + query,{timeout:60000})
            await scene('meal').waitFor()
            await page.evaluate(() => document.fonts.ready)
        }
        const capture = async suffix => {
            if (!output) return
            await card.evaluate(el => el.scrollIntoView({block:'start',behavior:'instant'}))
            await page.evaluate(() => new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(done))))
            await page.screenshot({path:output + '/' + name + '-' + suffix + '.png'})
        }
        await open('journal')
        await original.waitFor()
        assert.equal(await original.locator('img').count(),3)
        assert.equal(await original.locator('..').locator('[data-scene]').count(),0)
        for (const key of ['meal','cafe','play']) {
            const art = scene(key)
            assert.deepEqual(await art.locator('[data-species]').evaluateAll(els=>els.map(el=>el.dataset.species)),['cat','dog'])
            assert.equal(await art.locator('[data-travel=camera]').count(),1)
            assert.equal(await art.getAttribute('aria-hidden'),'true')
            assert.equal(await art.locator('img').count(),0)
            await art.evaluate(async el => {
                const canvas = el.firstElementChild
                for (const layer of [null,'::after']) {
                    const src = getComputedStyle(canvas,layer).backgroundImage.match(/url\("(.+)"\)/)?.[1]
                    if (!src || !src.includes('/day-scenes/')) throw new Error('Missing illustration')
                    const image = new Image()
                    image.src = src
                    await image.decode()
                }
            })
        }
        for (const width of widths) {
            await page.setViewportSize({width,height:width>=768 ? 1024 : 844})
            const dimensions = el => {
                const box = el.getBoundingClientRect()
                return [box.x,box.width,box.height,getComputedStyle(el).borderRadius]
            }
            const expected = await original.evaluate(dimensions)
            for (const key of ['meal','cafe','play']) {
                assert.deepEqual(await scene(key).evaluate(dimensions),expected)
            }
            assert.ok(Math.abs(expected[1]/expected[2]-2.06)<.001)
            assert.equal(expected[3],'16px')
            assert.ok(await home.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
            if (width===390 || width===1440) await capture(width)
        }
        await page.setViewportSize({width:390,height:844})
        const before = await card.evaluate(el=>el.getBoundingClientRect().height)
        await card.focus()
        await card.press('Enter')
        await button('데이트 관리').waitFor()
        assert.equal(await page.locator('dialog [data-scene]').count(),0)
        assert.equal(await page.locator('dialog [data-art=restaurant]').count(),2)
        await button('데이트 관리').click()
        await button('하루 꾸미기').click()
        await page.getByPlaceholder('오늘을 어떤 이름으로 기억할까요?').fill('우리의 하루')
        await page.locator('dialog textarea').fill('기억하고 싶은 그날')
        await button('저장하기').click()
        await button('데이트 관리').waitFor()
        await page.keyboard.press('Escape')
        await page.locator('dialog').waitFor({state:'hidden'})
        assert.ok(await card.evaluate(el=>el.getBoundingClientRect().height)>before)
        await capture('note')
        for (const mode of ['장소별','갤러리']) {
            await button(mode).click()
            assert.equal(await home.locator('[data-scene]').count(),0)
        }
        await button('날짜별').click()
        await scene('meal').waitFor()
        for (const [species,theme] of [['dog','green'],['bear','sky'],['mochi','black'],['hamster','pink']]) {
            await page.evaluate(value=>localStorage.setItem('duribun.theme',value),theme)
            await open('journal&species=' + species)
            assert.equal(await scene('meal').locator('[data-species]').first().getAttribute('data-species'),species)
            assert.equal(await page.locator('html').getAttribute('data-theme'),theme)
            await capture(species)
        }
        if (output) {
            await page.setViewportSize({width:390,height:1024})
            await capture('all')
            await open('home')
            await capture('default-pair')
        }
        assert.deepEqual(errors,[])
        console.log('PASS',name,widths.join(','),'2.06:1, 5 species, 4 themes, collage, detail, note, modes')
    } finally {
        await browser.close()
    }
}
