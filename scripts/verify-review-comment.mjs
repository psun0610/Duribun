import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try {
    const page=await browser.newPage({viewport:{width:360,height:720},hasTouch:true,isMobile:true})
    const button=name=>page.getByRole('button',{name,exact:true})
    const field=page.getByRole('textbox',{name:'한 줄 후기',exact:true,disabled:false})
    const size=()=>field.evaluate(el=>[el.clientHeight,el.scrollHeight])
    page.setDefaultTimeout(11000)
    await page.goto('http://127.0.0.1:'+(process.env.PORT||3276)+'/dev/v2-qa?screen=write',{timeout:45000})
    await field.waitFor()
    assert.equal(await field.getAttribute('autocomplete'),'off')
    assert.equal(await field.getAttribute('rows'),'2')
    const [initial]=await size()
    await field.fill('커피가 고소해요.\n다음엔 테라스에서 먹고 싶어요.')
    assert.equal((await size())[0],initial)
    await field.fill('봄\n여름\n가을\n겨울')
    assert.ok((await size())[0]>initial)
    if(process.argv.includes('--capture')){
        await field.evaluate(el=>el.scrollIntoView({block:'center'}))
        await page.screenshot({path:'../qa-buttons/long-text.png',animations:'disabled'})
    }
    const text='오늘은\n'+'가'.repeat(295)+'🍓'
    await field.fill(text+'초과')
    assert.equal(await field.inputValue(),text)
    const [large,scroll]=await size()
    assert.ok(large>initial && large>=scroll)
    await page.setViewportSize({width:768,height:950})
    await page.waitForFunction(([el,prev])=>el.clientHeight<prev,[await field.elementHandle(),large])
    await field.fill('짧게')
    assert.equal((await size())[0],initial)
    await field.fill(text)
    for(const slider of await page.getByRole('slider').all()) await slider.press('End')
    await button('조용해요').click()
    await button('저장하고 함께 보기').click()
    await page.locator('article p').filter({hasText:'오늘은'}).first().waitFor()
    assert.equal(await page.locator('article p').filter({hasText:'오늘은'}).first().textContent(),text)
    await button('내 후기 수정').click()
    await field.waitFor()
    assert.equal(await field.inputValue(),text)
    assert.ok((await size())[0]>initial)
    console.log('PASS two rows, multiline growth, shrink, width change, 300 code points, no suggestions, save and reopen')
} finally {await browser.close()}
