import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { chooseRegion } from './choose-option.mjs'

const useWebKit = process.argv.includes('--webkit')
const browser = await (useWebKit ? webkit.launch() : chromium.launch({channel:'msedge'}))
const origin = 'http://127.0.0.1:'+Number(process.env.PORT || 3385)+'/dev/v2-qa?screen=care'
try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
    page.setDefaultTimeout(12000)
    const button = name => page.getByRole('button',{name,exact:true})
    await page.route('**/api/pair-books?*',route=>route.fulfill({json:{ok:true,revision:0,pages:[],album:[]}}))
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    const primary=async (locator,width)=>{
        await page.setViewportSize({width,height:width===320?568:844})
        await locator.waitFor()
        assert.ok(await locator.isEnabled())
        await page.evaluate(()=>document.fonts.ready)
        await locator.evaluate(async el=>{
            await new Promise(resolve=>requestAnimationFrame(resolve))
            await Promise.allSettled(el.getAnimations().map(animation=>animation.finished))
        })
        const {style,clipped,token}=await locator.evaluate(el=>{
            const s=getComputedStyle(el)
            const rect=el.getBoundingClientRect()
            const sample=document.createElement('span')
            sample.style.textShadow='var(--primary-label-shadow)'
            el.append(sample)
            const token=getComputedStyle(sample).textShadow
            sample.remove()
            const label=document.createRange()
            label.selectNodeContents(el)
            const text=label.getBoundingClientRect()
            return {
                style:Object.fromEntries(['backgroundColor','color','fontSize','fontWeight','lineHeight',
                    'borderRadius','minHeight','padding','textShadow','boxShadow'].map(k=>[k,s[k]])),
                clipped:rect.left<0 || rect.right>innerWidth || rect.bottom>innerHeight+1 ||
                    text.left<rect.left || text.right>rect.right+1 || text.height>parseFloat(s.lineHeight)+2 ||
                    [el,...el.querySelectorAll('span')].some(node=>node.scrollWidth>node.clientWidth+1 || node.scrollHeight>node.clientHeight+1),
                token
            }
        })
        assert.equal(clipped,false,width+' '+JSON.stringify(style))
        assert.notEqual(token,'none')
        assert.equal(style.textShadow,token)
        assert.equal(style.backgroundColor,'rgb(255, 107, 157)')
        assert.equal(style.color,'rgb(255, 255, 255)')
        return style
    }
    await page.goto(origin.replace('screen=care','screen=add'),{timeout:45000,waitUntil:'domcontentloaded'})
    await button('다녀온 곳 기록').click()
    await chooseRegion(page,'경기')
    await page.getByLabel('장소명',{exact:true}).fill('힙포')
    const targets=new Map()
    for (const width of [320,390]) targets.set(width,await primary(button('주소 검색하기'),width))
    await page.goto(origin+'&room=1&milk=1',{timeout:45000,waitUntil:'domcontentloaded'})
    await button('돌봄 기록').click()
    const history = page.getByRole('dialog',{name:'돌봄 기록'})
    await history.getByText('오늘은 아직 돌봄 기록이 없어요.').waitFor()
    assert.doesNotMatch(await history.innerText(),/쿠키 주기/)
    await page.keyboard.press('Escape')
    await history.waitFor({state:'hidden'})
    const open = button('옷장').last()
    await open.click()
    const popup = page.getByRole('dialog',{name:'모찌의 옷장'})
    await popup.getByRole('region',{name:'두리 모습'}).waitFor()
    await page.waitForTimeout(320)
    for (const [width,height] of [[320,568],[360,640],[390,844],[568,320],[660,375],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
        await page.setViewportSize({width,height})
        const box=await popup.boundingBox()
        assert.ok(box.x>=11 && box.y>=11 && box.x+box.width<=width-11 && box.y+box.height<=height-11,JSON.stringify(box))
        assert.ok(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.querySelector('main').scrollWidth<=el.clientWidth+1))
        const panel = popup.getByRole('region',{name:'내 소품'}).locator('..')
        const tall = await panel.evaluate(el=>el.clientHeight)
        assert.ok(tall>70,JSON.stringify({width,height,tall}))
        console.log(width,height,Math.round(box.width),Math.round(box.height),tall)
    }
    await page.setViewportSize({width:390,height:844})
    await popup.getByRole('button',{name:'상점'}).click()
    await popup.getByRole('button',{name:/푸딩 모자/}).click()
    for(const [width,style] of targets) assert.deepEqual(await primary(button('무료로 받기'),width),style)
    await button('원래대로').click()
    await popup.getByRole('button',{name:'옷장'}).click()
    await popup.getByRole('button',{name:'데이지 백팩'}).click()
    await popup.getByText('미리보기 데이지 백팩').waitFor()
    for(const [width,style] of targets) {
        assert.deepEqual(await primary(button('우리 두리에 적용'),width),style)
        console.log('PASS primary controls',width,style)
    }
    await button('우리 두리에 적용').click()
    await popup.getByText('우리 두리에 적용했어요.').waitFor()
    await page.goBack()
    await popup.waitFor({state:'hidden'})
    await open.click()
    await popup.getByText('착용 중 데이지 백팩').waitFor()
    await page.mouse.click(4,4)
    await popup.waitFor({state:'hidden'})
    await button('돌봄 기록').waitFor()
    await button('산책 나가기').click()
    const outing=page.locator('dialog.pairOuting[open]')
    await outing.getByRole('button',{name:'옷장'}).click()
    await popup.getByRole('button',{name:'뒤로 가기'}).click()
    await popup.waitFor({state:'hidden'})
    await outing.getByRole('button',{name:'방으로 돌아가기'}).waitFor()
    await page.goto(origin+'&wardrobe=1',{timeout:45000,waitUntil:'domcontentloaded'})
    await page.getByRole('heading',{name:'모찌의 옷장'}).waitFor()
    assert.equal(await page.locator('dialog[open]').count(),0)
    assert.equal(Math.round((await page.getByRole('main').boundingBox()).height),844)
    await page.goto(origin,{timeout:45000,waitUntil:'domcontentloaded'})
    const entry=page.locator('[data-room-trigger]').first()
    await entry.waitFor()
    const sizes=await entry.evaluate(el=>{
        const style=getComputedStyle(el)
        return [style.paddingBlockStart,style.paddingInlineStart,el.offsetHeight]
    })
    // The compact room entry uses the same 6 × 12 px inset as a small chip.
    assert.deepEqual(sizes.slice(0,2),['6px','12px'])
    assert.ok(sizes[2]>=44)
    console.log('PASS',useWebKit?'WebKit':'Edge',sizes)
} finally {
    await browser.close()
}
