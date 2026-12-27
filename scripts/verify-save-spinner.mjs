import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const origin = 'http://127.0.0.1:' + (process.env.PORT || 3236)
const isWebkit = process.argv.includes('--webkit')
const browser = isWebkit ? await webkit.launch()
    : await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})

// The development preview uses an in-memory API. Pause only that fixture in
// the browser, leaving the app's submit, retry, refresh and modal logic intact.
const intercept = async page => {
    await page.route('**/*', async route => {
        const {origin:host,pathname} = new URL(route.request().url())
        if (host !== origin) return route.abort()
        if (pathname.startsWith('/api/')) return route.fulfill({status:204})
        if (!/\/_next\/static\/chunks\/src_[^/]+\.js$/.test(pathname) ||
            pathname.includes('src_features_')) return route.continue()
        const response = await route.fetch()
        const source = await response.text()
        const marker = /run:\s*async\s*\(action,\s*input\s*=\s*\{\}\)\s*=>\s*\{(?=\s*if\s*\(action === 'state' && listFailed\))/
        const body = source.replace(marker, `$&
            if (window.saveProbe?.action === action) {
                const probe = window.saveProbe;
                if (++probe.calls > 1) return {ok:false,error:'busy'};
                const outcome = await new Promise(done=>{probe.finish = done});
                if (outcome === 'throw') throw Error('QA offline');
                if (outcome === 'error') return {ok:false,error:'invalid'};
            }`)
        await route.fulfill({response,body})
    })
}

const verify = async (width,height,mobile) => {
    const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
        serviceWorkers:'block',reducedMotion:mobile?'no-preference':'reduce'})
    page.setDefaultTimeout(16000)
    page.setDefaultNavigationTimeout(90000)
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss()})
    await intercept(page)
    const open = screen=>page.goto(origin+'/dev/v2-qa?screen='+screen)
    const button = name=>page.getByRole('button',{name,exact:true})
    const click = name=>button(name).click()
    const see = text=>page.getByText(text,{exact:true}).first().waitFor()
    const status = page.locator('[data-save-spinner]')
    const spinner = status.locator('span[aria-hidden=true]')
    const success = page.getByRole('dialog',{name:'방문 기록을 남겼어요'})
    const idle = async ()=>assert.equal(await status.count(),0)
    const centered = async () => {
        await spinner.waitFor()
        assert.equal(await status.count(),1)
        assert.equal(await status.getAttribute('role'),'status')
        assert.match(await status.textContent(),/저장 중/)
        const result = await spinner.evaluate(el=>{
            const box = el.getBoundingClientRect()
            const x=box.x+box.width/2,y=box.y+box.height/2
            const {width,height,offsetLeft,offsetTop} = window.visualViewport
            return {dx:x-offsetLeft-width/2,dy:y-offsetTop-height/2,
                top:document.elementFromPoint(x,y)?.closest('dialog')===el.closest('dialog'),
                animated:el.getAnimations().some(animation=>animation.playState==='running' &&
                    animation.effect?.getTiming().iterations===Infinity)}
        })
        assert.ok(Math.abs(result.dx)<1 && Math.abs(result.dy)<1,JSON.stringify(result))
        assert.ok(result.top,'spinner underneath another dialog')
        if (!mobile) assert.ok(!result.animated,'reduced motion')
    }
    const submit = async (label,action,outcome='ok',capture='') => {
        await idle()
        const sheets = page.locator('dialog[open]')
        const count = await sheets.count()
        const target = (count ? sheets.last() : page).getByRole('button',{name:label,exact:true})
        await target.scrollIntoViewIfNeeded()
        const original = await target.elementHandle()
        const dimensions = el=>[el.offsetWidth,el.offsetHeight,el.innerText]
        const before = await original.evaluate(dimensions)
        await page.evaluate(action=>{window.saveProbe={action,calls:0}},action)
        if (mobile) await target.tap()
        else await target.press('Enter')
        await page.waitForFunction(()=>window.saveProbe.calls>0)
        await centered()
        assert.ok(await original.isDisabled(),label)
        assert.deepEqual(await original.evaluate(dimensions),before)
        assert.equal(await original.$('[data-skeleton],span[aria-hidden=true]'),null)
        if (capture && process.argv.includes('--capture')) await page.screenshot({
            path:'../qa-saving-release/'+(isWebkit?'webkit':'edge')+'-'+width+'-'+capture+'.png',
        })
        if (mobile && capture==='profile') {
            // Simulate an on-screen keyboard without resizing the layout viewport.
            await page.evaluate(()=>{
                Object.defineProperties(visualViewport,{height:{value:440},offsetTop:{value:48}})
                visualViewport.dispatchEvent(new Event('resize'))
                visualViewport.dispatchEvent(new Event('scroll'))
            })
            await page.waitForTimeout(100)
            await centered()
        }
        const box = await original.boundingBox()
        if (mobile) await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
        else await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
        await page.keyboard.press('Enter')
        await page.keyboard.press('Escape')
        await page.mouse.click(3,3)
        await page.waitForTimeout(260)
        await centered()
        assert.equal(await sheets.count(),count+1)
        assert.ok(await original.isVisible())
        assert.equal(await page.evaluate(()=>window.saveProbe.calls),1)
        await page.evaluate(result=>window.saveProbe.finish(result),outcome)
        await status.waitFor({state:'detached'})
        if (outcome!=='ok') {
            await page.getByRole('alert').filter({hasText:outcome==='throw'?'저장 결과를 아직':'입력한 내용을'}).waitFor()
            assert.ok(await target.isEnabled())
        }
        console.log('PASS',width,label,action,outcome)
    }

    await open('write')
    const line = page.locator('#line')
    const write = '저장하고 함께 보기'
    const update = '변경 저장하기'
    await button(write).waitFor()
    assert.ok(await button(write).isDisabled())
    await idle()
    for (const star of await page.getByRole('slider').all()) await star.press('End')
    await click('조용해요')
    await line.fill('저장 후에도 남을 후기')
    await submit(write,'review','error','write')
    assert.equal(await line.inputValue(),'저장 후에도 남을 후기')
    await submit(write,'review')
    await see('저장 후에도 남을 후기')
    await click('내 후기 수정')
    await line.fill('수정한 후기')
    await submit(update,'review','throw')
    assert.equal(await line.inputValue(),'수정한 후기')
    await submit(update,'review')
    await see('수정한 후기')

    await open('add')
    await click('다녀온 곳 기록')
    await click('장소 직접 등록하기')
    const name = page.getByLabel('장소 이름',{exact:true})
    await name.fill('테스트 기록')
    assert.ok(await button('방문 저장하기').isDisabled())
    await idle()
    await page.getByLabel('도로명 또는 지번 주소').fill('부산 수영구 광안해변로 219')
    await click('주소 확인')
    await page.locator('dialog[open]').getByRole('button',{name:'음식점',exact:true}).click()
    await submit('방문 저장하기','match','error')
    assert.equal(await name.inputValue(),'테스트 기록')
    await submit('방문 저장하기','register','ok','register')
    await success.waitFor()

    await open('add')
    await click('데이트 후보 추가')
    const search = page.getByRole('searchbox')
    await search.fill('페이지목록')
    await button('검색').locator('span[aria-hidden=true]').waitFor()
    await idle()
    await page.getByText('산책길 카페 1',{exact:true}).click()
    const memo = page.getByLabel('메모 (선택)')
    await memo.fill('나중에 만나기')
    await submit('데이트 후보 추가','register','throw')
    assert.equal(await memo.inputValue(),'나중에 만나기')
    await submit('데이트 후보 추가','register')
    await see('데이트 픽에 저장했어요.')
    await submit('다녀왔어요','visit','ok','visit')
    await success.waitFor()

    await open('wish')
    await page.evaluate(()=>{window.saveProbe={action:'interest',calls:0}})
    await click('내 픽 취소')
    await page.waitForFunction(()=>window.saveProbe.calls>0)
    await idle()
    await page.evaluate(()=>window.saveProbe.finish('ok'))
    await button('나도 픽하기').waitFor()
    await click('후보 자세히 보기')
    await page.locator('dialog[open]').getByRole('button',{name:'다녀왔어요'}).waitFor()
    await submit('다녀왔어요','visit')
    await success.waitFor()
    await open('detail')
    await click('수정')
    const date = page.getByLabel('방문 날짜')
    await date.fill('2025-04-02')
    await submit(update,'updatePlace','error')
    assert.equal(await date.inputValue(),'2025-04-02')
    await submit(update,'updatePlace')
    await see('2025년 4월 2일')

    await open('me')
    await click('내 프로필 수정')
    await page.getByLabel('닉네임').fill('봄날')
    await submit('저장하기','profile','ok','profile')
    await see('봄날')
    await open('care&wardrobe=1')
    await page.getByRole('group',{name:'쓰다듬기 반응'}).getByText('뒤돌아 씰룩').click()
    await submit('우리 두리에 적용','equip')
    await see('우리 두리에 적용했어요.')
    assert.deepEqual(errors,[])
    await page.unrouteAll({behavior:'wait'})
    await page.close()
}

try {
    await verify(390,844,true)
    await verify(1440,900,false)
} finally {
    for (const page of browser.contexts().flatMap(context=>context.pages())) {
        await page.unrouteAll({behavior:'ignoreErrors'})
    }
    await browser.close()
}
