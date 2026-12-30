import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { chooseRegion } from './choose-option.mjs'

const base = 'http://127.0.0.1:' + (process.env.PORT || 3176) + '/dev/v2-qa?screen='
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined})
try {
    const page = await browser.newPage({
        viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/136.0 Mobile Safari/537.36',
    })
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    await page.addInitScript(() => {
        const media = window.matchMedia.bind(window)
        window.matchMedia = query => query.includes('display-mode: standalone') ? {matches:true} : media(query)
    })
    const click = name => page.getByRole('button',{name,exact:typeof name==='string'}).first().click()
    const check = async (tab,depth=0,root=false) => {
        await page.waitForFunction(([tab,n,root]) => {
            const state = history.state
            const layers = [...document.querySelectorAll('dialog[open]')]
                .reduce((sum,d)=>sum+Number(d.dataset.backSteps || 1),0)
            return state?.journalTab===tab && (state.journalDialog||0)===n && layers===n &&
                !!state.journalRoot===root && !document.querySelector('dialog[data-closing]')
        },[tab,depth,root],{timeout:8000})
    }
    const prev = async (...args) => { await page.goBack(); await check(...args) }
    const openManual = async () => {
        await click('다녀온 곳 기록')
        await chooseRegion(page,'대구')
        await page.getByRole('textbox',{name:'장소명',exact:true}).fill('골목 식당')
        await click('주소 직접 입력')
        await page.getByRole('textbox',{name:'주소',exact:true}).waitFor()
        await check('home',3)
    }
    const home = ['home',0,true]
    const hint = page.getByText('한 번 더 누르면 앱이 종료돼요',{exact:true})
    await page.goto(base+'home')
    await click('장소별')
    await click(/^소담, 서울/)
    await click('장소 관리')
    await click('방문 수정')
    await check('home',2)
    await prev('home',1)
    await prev(...home)
    assert.equal(await hint.count(),0)
    for (let i=0;i<2;i++) {
        await page.keyboard.press('Escape')
        await hint.waitFor({timeout:2000})
        await hint.waitFor({state:'hidden',timeout:3500})
    }
    await click('데이트 픽')
    await page.locator('article button[aria-expanded]').first().click()
    await click('후보 더보기')
    await check('wish',1)
    await prev('wish')
    await click('지도')
    await click(/^소담.*4.8/)
    await click('장소 관리')
    await click('방문 수정')
    await check('map',2)
    await prev('map',1)
    await prev('map')
    await click('마이')
    await click('연결 끊기')
    await click('다음')
    await check('me',2)
    await prev('me',1)
    await prev('me')
    await prev('map')
    await prev('wish')
    await prev(...home)
    await click('장소 추가')
    await openManual()
    await page.getByRole('textbox',{name:'주소',exact:true}).fill('대구 중구 동성로 12')
    await page.getByRole('checkbox',{name:'입력한 주소를 확인했어요'}).check()
    await click('방문 정보 입력하기')
    await check('home',4)
    await prev('home',3)
    assert.equal(await page.getByRole('textbox',{name:'주소',exact:true}).inputValue(),'대구 중구 동성로 12')
    await prev('home',2)
    assert.equal(await page.getByRole('textbox',{name:'장소명',exact:true}).inputValue(),'골목 식당')
    await prev('home',1)
    await prev(...home)
    await page.waitForFunction(()=>history.state?.journalRoot && !history.state?.journalDialog)
    await page.waitForTimeout(200)
    await page.goto(base+'write')
    await check('home',2)
    const draft=page.getByRole('dialog',{name:'별점 남기기'}).locator('#line')
    await draft.fill('작성 중')
    page.once('dialog',d=>d.dismiss())
    await page.goBack()
    await check('home',2)
    assert.equal(await draft.inputValue(),'작성 중')
    page.once('dialog',d=>d.accept())
    await prev('home',1)
    await prev(...home)
    for (const duringRender of [false,true]) {
        for (const reload of [true,false]) {
            await page.goto(base+'add')
            await openManual()
            const rootKey = await page.evaluate(() => {
                const nav = window.navigation
                return nav.entries()[nav.currentEntry.index-3].key
            })
            if (reload) await page.reload()
            else await page.goto(page.url())
            await check('home',1)
            assert.equal(page.url(),base+'add&page=add%2Fvisited')
            if (duringRender) {
                // Trigger an unrelated childList mutation before the app handles
                // popstate. Do not fake history or dispatch a synthetic Back.
                await page.evaluate(() => {
                    window.addEventListener('popstate', () => {
                        document.body.append(document.createTextNode(''))
                    },{capture:true,once:true})
                })
            }
            await prev(...home)
            assert.equal(page.url(),base+'add')
            // Another page can also report home with no open dialogs.
            assert.equal(await page.evaluate(() => window.navigation.currentEntry.key),rootKey)
        }
    }
    console.log('PASS journal Back, nested layers, reload, draft protection and simulated Android exit hint')
} finally {
    await browser.close()
}
