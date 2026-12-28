import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
    page.setDefaultTimeout(10000)
    page.setDefaultNavigationTimeout(45000)
    const cdp=await page.context().newCDPSession(page)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    await page.goto('http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=care')
    const button=name=>page.getByRole('button',{name,exact:true})
    const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
    const hold=async (name,kind,cancel=false)=>{
        const target=name==='두리 쓰다듬기'?page.locator('button[data-walker=self]'):button(name)
        await target.waitFor()
        await target.scrollIntoViewIfNeeded()
        const box=await target.boundingBox()
        const x=box.x+box.width/2, y=box.y+box.height/2
        if (name.startsWith('두리 쓰다듬기,')) {
            assert.equal(await target.evaluate(el=>getComputedStyle(el).webkitTapHighlightColor),'rgba(0, 0, 0, 0)')
        }
        await touch('touchStart',{x,y})
        if (name==='두리 쓰다듬기') await touch('touchMove',{x:x+14,y})
        const art=page.locator('[data-rx="'+kind+'"]:visible')
        await art.waitFor({timeout:2500})
        if (!cancel) {
            if (kind==='wiggle') await art.locator('[data-view=back]').waitFor({timeout:1200})
            // Observe a single mounted reaction beyond its one-shot duration.
            const frames=await art.evaluate(async svg=>{
                const start=performance.now(),views=new Set(),poses=new Set()
                do {
                    await new Promise(resolve=>requestAnimationFrame(resolve))
                    if (!svg.isConnected) throw new Error(svg.dataset.rx+' stopped before touchend')
                    const body=svg.querySelector('[data-view]')
                    if (svg.dataset.rx==='wiggle' && body.dataset.view!=='back') throw new Error('Wiggle turned again')
                    if (performance.now()-start>1650) {
                        views.add(body.dataset.view)
                        const part=body.querySelector('[data-species] > g:last-child') || body
                        poses.add(getComputedStyle(part).transform)
                    }
                } while (performance.now()-start<2450)
                return {views:views.size,poses:poses.size}
            })
            assert.ok(kind==='spin'?frames.views>1:frames.poses>1,kind+' froze during hold')
        }
        await touch(cancel?'touchCancel':'touchEnd')
        await art.waitFor({state:'hidden',timeout:1900})
        await page.locator('[data-walker][data-reaction], [aria-label="두리 모습"][data-playing=true]').waitFor({state:'hidden'})
        console.log('PASS',name,kind,cancel?'cancel':'hold and release')
    }
    await button('모찌 돌보기').waitFor()
    for (const [kind,label] of [['heart','하트 뿅'],['wiggle','뒤돌아 씰룩'],['spin','빙글 뾰로롱']]) {
        await button('모찌 돌보기').click()
        await page.locator('.roomTop').getByRole('button',{name:'옷장'}).click()
        const choice=page.getByRole('group',{name:'쓰다듬기 반응'}).getByText(label,{exact:false})
        await choice.click()
        await page.locator('[data-rx="'+kind+'"]').waitFor()
        await page.locator('[data-rx]').waitFor({state:'hidden',timeout:2500})
        await hold('두리 쓰다듬기, '+label,kind)
        if (kind==='wiggle') await hold('두리 쓰다듬기, '+label,kind,true)
        if (kind!=='heart') {
            await button('우리 두리에 적용').click()
            await page.getByText('우리 두리에 적용했어요.').waitFor()
        }
        await page.getByRole('dialog',{name:'모찌의 옷장'}).getByRole('button',{name:'뒤로 가기'}).click()
        await page.getByRole('dialog',{name:'모찌의 옷장'}).waitFor({state:'hidden'})
        await button('돌봄 기록').waitFor()
        await button('뒤로 가기').click()
        await page.locator('[data-skeleton=map]').waitFor({state:'hidden'})
        await hold('두리 쓰다듬기',kind)
        if (kind==='wiggle') await hold('두리 쓰다듬기',kind,true)
    }
    assert.deepEqual(errors,[])
} finally {
    await browser.close()
}
