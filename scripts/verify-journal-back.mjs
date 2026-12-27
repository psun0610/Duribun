import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = 'http://127.0.0.1:' + (process.env.PORT || 3176) + '/dev/v2-qa?screen='
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined})
try {
    const page = await browser.newPage({
        viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/136.0 Mobile Safari/537.36',
    })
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
    const home = ['home',0,true]
    const hint = page.getByText('한 번 더 누르면 앱이 종료돼요',{exact:true})
    await page.goto(base+'home')
    await click(/^소담, 서울/)
    await click(/수정/)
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
    await click('후보 자세히 보기')
    await check('wish',1)
    await prev('wish')
    await click('지도')
    await click(/^소담.*4.8/)
    await click(/수정/)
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
    await click('다녀온 곳 기록')
    await click(/직접 등록/)
    await check('home',3)
    await prev('home',2)
    await prev('home',1)
    await prev(...home)
    await page.goto(base+'write')
    await page.locator('textarea').first().fill('작성 중')
    page.once('dialog',d=>d.dismiss())
    await page.goBack()
    await check('home',2)
    assert.equal(await page.locator('textarea').first().inputValue(),'작성 중')
    page.once('dialog',d=>d.accept())
    await prev('home',1)
    await prev(...home)
    await page.goto(base+'add')
    await click('다녀온 곳 기록')
    await click(/직접 등록/)
    await check('home',3)
    await page.reload()
    await check('home',1)
    assert.equal(page.url(),base+'add')
    await prev(...home)
    assert.equal(page.url(),base+'add')
    await page.goto(base+'add')
    await click('다녀온 곳 기록')
    await click(/직접 등록/)
    await check('home',3)
    await page.goto(base+'add')
    await check('home',1)
    assert.equal(page.url(),base+'add')
    await prev(...home)
    assert.equal(page.url(),base+'add')
    console.log('PASS journal Back, nested layers, reload, draft protection and simulated Android exit hint')
} finally {
    await browser.close()
}
