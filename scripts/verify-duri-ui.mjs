import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { chooseRegion } from './choose-option.mjs'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const capture=process.argv.includes('--capture')
try {
    for(const width of [390,360,768,1024,1440,1920]){
        const page=await browser.newPage({viewport:{width,height:width<720?844:950},hasTouch:width<720,reducedMotion:width===360?'reduce':'no-preference'})
        page.setDefaultTimeout(13000)
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        const shot=async key=>{
            if(!capture || ![360,390,1440].includes(width)) return
            await page.locator('[data-skeleton=map]:visible').first().waitFor({state:'hidden',timeout:18000})
            await page.screenshot({path:'../ux20-'+width+'-'+key+'.png'})
        }
        const root='http://127.0.0.1:'+(process.env.PORT||3236)+'/dev/v2-qa?screen='
        const button=name=>page.getByRole('button',{name,exact:true})
        await page.goto(root+'home')
        const duri=button('두리 쓰다듬기')
        await duri.waitFor()
        await page.waitForTimeout(700)
        const map=page.locator('[aria-label="우리 동네 지도"]')
        const insideMap=async target=>{
            const frame=await map.boundingBox(),item=await target.boundingBox()
            assert.ok(frame && frame.height>0 && item)
            assert.ok(item.x>=frame.x-1 && item.y>=frame.y-1 &&
                item.x+item.width<=frame.x+frame.width+1 && item.y+item.height<=frame.y+frame.height+1)
        }
        await insideMap(duri)
        if(width<720) await duri.tap()
        else await duri.click()
        assert.equal(await duri.getAttribute('data-reaction'),'tap')
        const box=await duri.boundingBox(),x=box.x+box.width/2,y=box.y+box.height*.38
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.mouse.move(x+28,y+4,{steps:6})
        await page.mouse.move(x-27,y,{steps:7})
        assert.equal(await duri.getAttribute('data-reaction'),'pet')
        const note=page.locator('[role=status][data-side]')
        await note.waitFor()
        await insideMap(note)
        await page.waitForTimeout(120)
        await shot('duri')
        await page.mouse.up()
        await page.waitForFunction(el=>!el.dataset.reaction,await duri.elementHandle())
        await duri.press('ArrowLeft')
        assert.equal(await duri.getAttribute('data-reaction'),'pet')
        await page.goto(root+'add')
        await button('다녀온 곳 기록').click()
        await chooseRegion(page,'대구')
        await page.getByRole('textbox',{name:'장소명',exact:true}).fill('골목 식당')
        await button('주소 검색하기').click()
        await page.getByRole('region',{name:'장소 검색 결과'}).getByText('골목 식당',{exact:true}).click()
        await button('기록 저장').waitFor()
        assert.equal(await page.getByRole('group',{name:'장소 분류'}).getByRole('button',{name:'음식점',exact:true}).getAttribute('aria-pressed'),'true')
        await page.waitForTimeout(590)
        await shot('auto')
        await button('기록 저장').click()
        await page.getByRole('dialog',{name:'방문 기록을 남겼어요'}).waitFor()
        await button('닫기').click()
        await page.locator('dialog[open]').waitFor({state:'hidden'})
        await page.getByRole('button',{name:/^골목 식당, /}).first().click()
        await button('수정').waitFor()
        await page.waitForTimeout(720)
        await shot('detail')
        const dialog=page.locator('dialog[open]')
        assert.equal(await dialog.locator('[aria-label$="위치 지도"]').count(),1)
        assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        await button('수정').click()
        await button('변경 저장하기').waitFor()
        await shot('edit')
        assert.deepEqual(errors,[])
        console.log('PASS gestures, default choice, detail map, edit',width)
        await page.close()
    }
} finally {
    await browser.close()
}
