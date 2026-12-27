import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

// The counts here are synthetic location IDs, never provider calls. Intercept
// all network traffic before navigating and use a fresh journal for each jump.
// --strict-transient rejects all location demand before intentional scrolling.
const wk = process.argv.includes('--webkit')
const strict = process.argv.includes('--strict-transient')
const port = Number(process.env.PORT || 3236)
const origin = new URL('http://127.0.0.1:' + port).origin
const viewport = {width:708, height:1261}
const rows = Array.from({length:103}, (_,i) => ({
    id:String(i), kind:'visited', version:1, live:'loading', name:'장소', address:'미상', region:'미상',
    // This test compares each virtual position to its original zero-based ID.
    category:'restaurant', date:'2026-01-01', recordedAt:new Date(Date.UTC(2026,0,1,1,0,-i)).toISOString(),
    average:i < 2 ? 5 - i / 2 : i === 22 ? 4 : 3, myRating:4, partnerRating:4,
    myRated:true, partnerRated:true, thumbnail:'perf-' + i,
}))
const resolve = id => ({...rows[Number(id)], live:'found', name:'방문지 ' + id, region:'서울',
    address:'서울 중구', longitude:126.95 + Number(id) * 0.0001, latitude:37.56})

const browser = await (wk ? webkit.launch() : chromium.launch({channel:'msedge'}))
const run = async mode => {
    const page = await browser.newPage({viewport, serviceWorkers:'block'})
    const errors = []
    const batches = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        if (url.pathname === '/api/journal/places') {
            const {ids, kind} = route.request().postDataJSON()
            assert.equal(kind, 'visited')
            if (ids) batches.push(ids)
            const items = ids ? ids.map(resolve) : rows
            const result = {ok:true, items, total:items.length, hasMore:false, counts:{candidate:0}}
            return route.fulfill({contentType:'application/x-ndjson',
                body:JSON.stringify(result) + '\n{"ok":true}\n'})
        }
        if (url.pathname.startsWith('/api/')) return route.fulfill({status:204})
        return route.continue()
    })
    await page.goto(origin + '/dev/v2-qa?screen=perf-feed', {waitUntil:'domcontentloaded', timeout:90000})
    await page.locator('button[aria-label^="방문지 0,"]').first().waitFor()
    await page.waitForTimeout(750)
    const initial = batches.flat()
    const first = batches.length
    assert.ok(initial.length >= 3 && initial.length <= 12)
    const atTop = async () => {
        assert.equal(await page.evaluate(() => scrollY), 0)
        assert.equal(batches.length, first)
    }
    if (mode === 'frames') {
        await page.waitForTimeout(10500)
        await atTop()
        await page.keyboard.press('Escape')
        await page.locator('body').focus()
        await page.locator('body').press('Escape')
        await page.waitForTimeout(500)
        await atTop()
        console.log('idle + Escape + body focus/press', {initial:initial.length, additional:0, y:0})
    }

    if (mode === 'steady') await page.keyboard.press('Escape')
    const jump = await page.evaluate(async mode => {
        const started = performance.now()
        const elapsed = () => Math.round(performance.now() - started)
        // Sample scrollY synchronously. On a busy page the observer can lag
        // behind the return to the top, even when the jump itself was short.
        const trace = window.locationTrace = []
        const fetch = window.fetch
        window.fetch = (...args) => {
            if (args[0] === '/api/journal/places') trace.push({ms:elapsed(), y:scrollY})
            return fetch(...args)
        }
        document.body.scrollIntoView({block:'center', behavior:'instant'})
        const y = scrollY
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
        if (mode === 'frames') {
            await frame()
            await frame()
        } else {
            await new Promise(resolve => setTimeout(resolve, mode === 'brief' ? 170 : 1000))
        }
        const positions = [...document.querySelectorAll('[data-virtual-list] [aria-posinset]')]
            .map(node => ({id:String(Number(node.getAttribute('aria-posinset')) - 1),
                bounds:node.getBoundingClientRect()}))
        const range = margin => positions.filter(({bounds}) =>
            bounds.bottom >= -margin && bounds.top <= innerHeight + margin).map(({id}) => id)
        const ms = elapsed()
        if (mode !== 'steady') scrollTo({top:0, behavior:'instant'})
        return {y, ms, visible:range(0), nearby:range(140)}
    }, mode)
    assert.ok(jump.y > viewport.height)
    await page.waitForTimeout(650)
    const requests = await page.evaluate(() => window.locationTrace)
    const added = batches.slice(first).flat()
    console.log(mode, {y:jump.y, ms:jump.ms, visible:jump.visible.length, nearby:jump.nearby.length,
        additional:added.length, requests})
    assert.equal(requests.length, batches.length - first)
    if (mode === 'steady' && (strict || !added.length)) {
        assert.ok(jump.visible.length > 0, 'no list rows at the midpoint')
        assert.equal(added.length, 0, 'unprompted jump fetched locations')
        await page.mouse.move(viewport.width / 2, viewport.height / 2)
        await page.mouse.wheel(0, 60)
        await page.waitForFunction(before => scrollY > before, jump.y, {timeout:5000})
        await page.waitForTimeout(1000)
        const view = await page.evaluate(() => {
            const rows = [...document.querySelectorAll('[data-virtual-list] [aria-posinset]')]
                .filter(node => {
                    const box = node.getBoundingClientRect()
                    return box.bottom > 0 && box.top < innerHeight
                })
            return {y:scrollY, visible:rows.map(node => String(Number(node.getAttribute('aria-posinset')) - 1))}
        })
        const fresh = batches.slice(first).flat()
        console.log('wheel', {y:view.y, visible:view.visible.length, additional:fresh.length})
        assert.ok(view.visible.length > 0 && view.visible.every(id => fresh.includes(id)), 'missing after wheel')
        assert.ok(fresh.length <= 20, 'wheel expanded the entire list')
    } else if (mode === 'steady') {
        assert.ok(jump.visible.length > 0)
        assert.ok(jump.visible.every(id => added.includes(id)), 'missing visible places')
        assert.ok(added.every(id => jump.nearby.includes(id)), 'requested distant places')
    } else {
        assert.equal(await page.evaluate(() => scrollY), 0)
    }
    assert.equal(new Set(batches.flat()).size, batches.flat().length)
    assert.deepEqual(errors, [])
    await page.close()
    return added.length
}

try {
    const frames = await run('frames')
    const brief = await run('brief')
    await run('steady')
    if (strict) assert.equal(frames + brief, 0, 'transient jumps fetched locations')
    console.log('PASS', wk ? 'WebKit' : 'Edge', {strict})
} finally {
    await browser.close()
}
