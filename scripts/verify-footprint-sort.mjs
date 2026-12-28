import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'

const origin = 'http://127.0.0.1:' + (process.env.PORT || 3236)
const safari = process.argv.includes('--webkit')
const engine = safari ? 'webkit' : 'edge'
const longName = '소담 ' + '한강 산책길 옆 작은 카페 '.repeat(3).trim()
const comments = ['창가에 오래 앉아 있고 싶었어. ', '해 질 때 또 오자. '].map(s => s.repeat(7).trim())
const high = '별점 높은 순', low = '별점 낮은 순', latest = '최신순'

// The local QA route supplies lists and details from one in-memory array, not HTTP.
// Change only its fixture values in this browser, before the two pages are sliced.
const data = `
    if (screen === 'home') {
        places.slice(0,24).forEach((place, i) => {
            place.name = (i === 20 ? ${JSON.stringify(longName)} : place.name) + ' ' + i
        })
        places[1].date = null
        places[4].date = places[0].date
        places[12].date = places[8].date
        places[12].recordedAt = places[8].recordedAt
        places[0].average = 4.71
        places[4].average = 4.73
        places[8].average = 2.5
        places[12].average = 4.2
        places[16].average = 2.5
        places[20].average = 5
        places[20].myReview.comment = ${JSON.stringify(comments[0])}
        places[20].partnerReview.comment = ${JSON.stringify(comments[1])}
        places[20].photos = places[0].photos
        Object.assign(places[20], {region:'대구 중구', address:'대구 중구', latitude:35.865, longitude:128.593})
    }
    if (screen === 'perf') places[199].average = 5
`
const ordered = [0,4,2,3,5,6,7,12,8,9,10,11,13,14,15,16,17,18,19,20,21,22,23,1]
const pending = ordered.filter(i => i % 4)
const expected = {
    [latest]: ordered,
    [high]: [20,0,4,12,8,16,...pending],
    [low]: [8,16,12,0,4,20,...pending],
}

const browser = safari ? await webkit.launch() : await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        locale:'ko-KR',reducedMotion:'reduce',serviceWorkers:'block'})
    const errors = []
    page.on('pageerror',error => errors.push(error.message))
    page.setDefaultTimeout(15000)
    await page.route('**/*',async route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin) return route.abort()
        if (url.pathname.startsWith('/api/tiles/')) return route.fulfill({status:204})
        const webpack = url.pathname === '/_next/static/chunks/app/dev/v2-qa/page.js'
        if (!webpack && !url.pathname.match(/^\/_next\/static\/chunks\/src_.*\.js$/)) return route.continue()
        const response = await route.fetch()
        const body = await response.text()
        const fixture = /if \(screen === ['"]mixed-dates['"]\) places\[1\]\.date = null;/
        const snippet = webpack ? JSON.stringify(data).slice(1,-1) : data
        return route.fulfill({response,body:body.replace(fixture, match => match + snippet)})
    })
    const button = name => page.getByRole('button',{name,exact:true})
    const sheet = page.getByRole('dialog')
    const open = async screen => {
        await page.goto(origin + '/dev/v2-qa?screen=' + screen,{waitUntil:'domcontentloaded',timeout:65000})
        await page.locator('[data-footprints=home][aria-busy=false]').waitFor()
        await page.evaluate(() => document.fonts.ready)
    }
    const capture = async name => {
        if (process.env.QA_CAPTURE_DIR) await page.screenshot({
            path:join(process.env.QA_CAPTURE_DIR,engine + '-390-' + name + '.png'),
            animations:'disabled',style:'nextjs-portal{display:none!important}',
        })
    }
    const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const alignments = new Map()
    const widths = [320,360,365,366,412,719,720,768,1024,1440,1920,390]
    const check = async type => {
        const home = type === 'home'
        const section = page.locator('[data-footprints=' + type + ']')
        const menu = section.locator('button[aria-haspopup=dialog]')
        const rows = section.locator(home ? 'button[aria-label*=", "] > span > b' : 'article:visible strong > span')
        const ids = async () => rows.evaluateAll(nodes => nodes.map(node => Number(node.textContent.split(' ').at(-1))))
        const pick = async value => {
            await menu.tap()
            const dialog = page.getByRole('dialog',{name:'정렬 기준'})
            await dialog.getByRole('button',{name:value,exact:true}).tap()

            await dialog.waitFor({state:'hidden'})
            assert.equal((await menu.textContent()).trim(), value)
        }
        await rows.first().waitFor()
        assert.equal((await menu.textContent()).trim(),latest)
        assert.deepEqual(await ids(),ordered)
        await pick(high)
        assert.deepEqual(await ids(),expected[high])
        for (const width of widths) {
            await page.setViewportSize({width,height:width < 720 ? 844 : 1000})
            await frame()
            const metrics = await section.evaluate(el => {
                const title = el.querySelector('h1,h2')
                const h = title.getBoundingClientRect()
                const first = title.parentElement.nextElementSibling.querySelector('button').getBoundingClientRect()
                const map = el.dataset.footprints === 'map' && el.previousElementSibling.getBoundingClientRect()
                const spacing = {
                    below:first.top - h.bottom,
                    before:!map ? h.top - el.getBoundingClientRect().top
                        : innerWidth < 720 ? h.top - map.bottom : el.getBoundingClientRect().left - map.right,
                }
                const r = el.querySelector('button[aria-haspopup=dialog] svg').getBoundingClientRect()
                return {font:getComputedStyle(title).fontSize,spacing,delta:Math.abs(h.y + h.height/2 - r.y - r.height/2),x:r.right,
                    overflow:Math.max(document.documentElement.scrollWidth - innerWidth,el.scrollWidth - el.clientWidth)}
            })
            assert.equal(metrics.font,width<=365?'17px':'19px',type+width)
            assert.ok(Math.abs(metrics.spacing.before - (home ? 18 : 24)) <= 1 &&
                Math.abs(metrics.spacing.below - 18) <= 1 && metrics.delta < 4 && metrics.overflow <= 1, type + width + JSON.stringify(metrics))
            if (home) alignments.set(width,metrics.x)
            else if (width < 720) assert.ok(Math.abs(alignments.get(width) - metrics.x) < 1, 'sort x at ' + width)
        }
        await section.evaluate(el => window.scrollBy(0,el.getBoundingClientRect().top - 80))
        await frame()
        await capture(type)
        await pick(low)
        assert.deepEqual(await ids(),expected[low])
        await menu.tap()
        assert.equal(await sheet.getByRole('button',{name:low}).getAttribute('aria-pressed'),'true')
        await page.keyboard.press('Escape')
        await sheet.waitFor({state:'hidden'})
        assert.deepEqual(await ids(),expected[low])
        await pick(latest)
        assert.deepEqual(await ids(),ordered)
        await pick(high)
        if (home) {
            for (const view of ['사진 보기','목록 보기']) {
                await button(view).tap()
                await button(view === '사진 보기' ? '목록 보기' : '사진 보기').waitFor()
                assert.equal(await sheet.count(),0)
                assert.deepEqual(await ids(),expected[high])
            }
            const due = section.getByRole('button',{name:/내 차례 \d+$/})
            await due.tap()
            assert.deepEqual(await ids(),ordered.filter(i => i % 2))
            await due.tap()
            await button('장소 검색').tap()
            await page.getByRole('searchbox').fill('소담')
            assert.deepEqual(await ids(),[20,0,9,18])
            await page.getByRole('searchbox').fill('일치하지않는검색어')
            await page.getByText('일치하는 장소가 없어요.').waitFor()
            await section.getByRole('button',{name:'닫기',exact:true}).tap()
            assert.deepEqual(await ids(),expected[high])
            await pick(low)
        } else {
            const lines = await section.locator('article').first().locator('strong > span, strong ~ span').evaluateAll(nodes =>
                nodes.map(n => {
                    const style = getComputedStyle(n)
                    return [style.whiteSpace,style.textOverflow,n.scrollWidth > n.clientWidth,n.querySelector('b')?.textContent]
                }))
            assert.deepEqual(lines.map(row => row.slice(0,3)),Array(3).fill(['nowrap','ellipsis',true]))
            assert.deepEqual(lines.slice(1).map(row => row[3]),['윤서','지우'])
            await rows.first().tap()
            for (const text of comments) await sheet.getByText(text,{exact:true}).first().waitFor()
            await capture('detail')
            await sheet.getByRole('button',{name:'닫기',exact:true}).tap()
            await sheet.waitFor({state:'hidden'})
            assert.deepEqual(await ids(),expected[high])
            await button('2개 지역 보기').tap()
            await button('서울 23곳 보기').waitFor()
            assert.equal(await menu.count(),0)
            await button('장소별 보기').tap()
            assert.deepEqual(await ids(),expected[high])
            await button('2개 지역 보기').tap()
            await button('서울 23곳 보기').tap()
            await button('지역 선택, 서울').waitFor()
            await section.getByRole('heading',{name:/화면 안의 장소/}).waitFor()
            assert.equal((await menu.textContent()).trim(),high)
            assert.deepEqual(await ids(),[0,2,1])
            await button('전국으로 돌아가기').tap()
            await button('지역 선택, 전국').tap()
            await page.getByRole('dialog',{name:'지역 선택'}).waitFor()
            await page.keyboard.press('Escape')
            await sheet.waitFor({state:'hidden'})
            await button('지도 안내').tap()
            await page.getByRole('dialog',{name:'둘의 지도'}).waitFor()
            await page.keyboard.press('Escape')
            await sheet.waitFor({state:'hidden'})
            if (await button('장소별 보기').isVisible()) await button('장소별 보기').tap()
            assert.deepEqual(await ids(),expected[high])
        }
        console.log('PASS',engine,type,'24 visits',widths.join('/'))
    }
    await open('home')
    await check('home')
    await button('지도').tap()
    await button('지역 선택, 전국').waitFor()
    await check('map')
    await button('홈').tap()
    await button('전체 발자국 정렬, ' + low).waitFor()
    if (!safari) {
        await open('perf')
        const section = page.locator('[data-footprints=home]')
        await section.locator('button[aria-haspopup=dialog]').tap()
        await sheet.getByRole('button',{name:high}).tap()
        await sheet.waitFor({state:'hidden'})
        const first = section.locator('[data-virtual-list] [aria-posinset="1"][aria-setsize="200"]')
        await first.getByRole('button',{name:/^테스트 장소 200, /}).waitFor()
        assert.ok(await section.locator('[aria-posinset]').count() < 200)
        console.log('PASS sort before virtualization, record 200 first')
    }
    assert.deepEqual(errors,[])
} finally {
    await browser.close()
}
