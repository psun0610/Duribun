import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const base='http://127.0.0.1:'+(process.env.PORT||3897)
const out=process.env.VISIT_SHOTS
const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===chromium?{channel:process.env.BROWSER_CHANNEL||'msedge'}:{})
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference',hasTouch:true})
page.setDefaultTimeout(25000)
const btn=name=>page.getByRole('button',{name,exact:true})
const current=page.locator('dialog[open]').last()
const wait=()=>page.waitForTimeout(430)
const state=async label=>{
    await wait()
    console.log(label,await page.evaluate(()=>[history.state?.journalTab,history.state?.journalDialog,document.querySelector('nav [aria-current]')?.textContent,...Array.from(document.querySelectorAll('dialog[open] h2'),e=>e.textContent)]))
}
await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
    return route.continue()
})
try{
    await page.goto(base+'/dev/v2-qa?screen=journal',{timeout:90000,waitUntil:'domcontentloaded'})
    await btn('마이').waitFor({timeout:30000})
    await btn('마이').tap()
    await state('me')
    await btn('홈').tap()
    await state('home')
    const cards=page.locator('[data-footprints=home] [class*="dateCard"]')
    await cards.first().tap()
    await state('day')
    const date=await current.locator('h2').first().textContent()
    await current.locator('button[class*="stop"]').first().tap()
    await state('place')
    await btn('장소 관리').waitFor()
    const place=await current.locator('h2').first().textContent()
    await page.evaluate(()=>document.fonts.ready)
    const position=await current.evaluate(n=>n.scrollTop)
    await btn('장소 관리').tap()
    await btn('방문 수정').tap()
    await state('edit')
    await page.goBack()
    await state('back from edit')
    assert.equal(await current.locator('h2').first().textContent(),place)
    assert.equal(Math.round(await current.evaluate(n=>n.scrollTop)),Math.round(position))
    const history=current.locator('section[class*="history"]').first()
    await history.scrollIntoViewIfNeeded()
    const metrics=await history.evaluate(h=>{
        const row=h.querySelector('header')
        const last=h.lastElementChild.querySelector('img,svg')
        const top=row.querySelector('h3')?.getBoundingClientRect().top
        return {top:top && top-h.getBoundingClientRect().top,bottom:h.getBoundingClientRect().bottom-last.getBoundingClientRect().bottom,
            controls:[...h.querySelectorAll('button')].map(b=>[b.offsetWidth,b.offsetHeight])}
    })
    console.log('history',metrics)
    if(out)await page.screenshot({path:out+'/history.png'})
    const loop=btn('이날의 기록')
    assert.equal(await loop.count(),0)
    await page.goBack()
    await state('back 1')
    assert.equal(await current.locator('h2').first().textContent(),date)
    await page.goBack()
    await state('back 2')
    assert.equal(await page.locator('dialog[open]').count(),0)
    await cards.first().waitFor()
    await cards.first().tap()
    await current.locator('button[class*="stop"]').first().tap()
    await btn('장소 관리').waitFor()
    await page.goBack()
    await page.goBack()
    await page.waitForFunction(()=>!document.querySelector('dialog[open]'))
    await state('rapid back')
    assert.equal(await page.evaluate(()=>history.state?.journalTab),'home')
    assert.equal(await page.evaluate(()=>history.state?.journalDialog||0),0)
    if(process.env.VISIT_SHOTS)for(const screen of ['compare','waiting']){
        await page.goto(base+'/dev/v2-qa?screen='+screen+'&tidy=1',{timeout:60000})
        await btn('장소 관리').waitFor()
        await page.evaluate(()=>document.fonts.ready)
        await wait()
        console.log(screen,await current.evaluate(d=>[d.clientHeight,d.scrollWidth,d.querySelector('[class*="manage"]')?.getBoundingClientRect().height]))
        await page.screenshot({path:process.env.VISIT_SHOTS+'/'+screen+'.png'})
        if(screen==='compare'){
            await current.getByText('항목별 별점 비교').click()
            await page.screenshot({path:out+'/expanded.png'})
        }
    }
}catch(error){
    console.log((await page.locator('body').innerText()).slice(0,300))
    throw error
}finally{await browser.close()}
