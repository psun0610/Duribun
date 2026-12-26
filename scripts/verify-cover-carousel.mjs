import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
const url='http://127.0.0.1:'+(process.env.PORT || 3276)+'/dev/v2-qa?screen=compare'
try {
    for (const mobile of [true,false]) {
        const page=await browser.newPage({viewport:{width:mobile?390:1440,height:mobile?844:950},
            isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'no-preference':'reduce'})
        page.setDefaultTimeout(10000)
        page.setDefaultNavigationTimeout(45000)
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
        await page.goto(url)
        const button=name=>page.getByRole('button',{name,exact:true})
        const group=page.getByRole('group',{name:'장소 사진',exact:true})
        const cover=button('사진 크게 보기 2장')
        const viewer=page.getByRole('dialog',{name:'사진 크게 보기'})
        const dialog=page.locator('dialog[open]')
        // Visibility precedes the end of the sheet's entry translation.
        const frame=()=>dialog.evaluate(async el=>{
            await Promise.all(el.getAnimations().map(animation=>animation.finished))
            const box=el.getBoundingClientRect()
            return {full:box.top===0 && box.left===0 && Math.abs(box.height-innerHeight)<1 && Math.abs(box.width-innerWidth)<1,
                radius:parseFloat(getComputedStyle(el).borderTopLeftRadius),grip:el.firstElementChild.offsetHeight>0}
        })
        const selected=async n=>{
            await group.getByText(n+'/2',{exact:true}).waitFor()
            // Check the visible image, not just the indicator updated halfway through a swipe.
            await page.waitForFunction(([button,index])=>{
                const image=button.querySelectorAll('img')[index]
                return image?.naturalWidth && Math.abs(image.getBoundingClientRect().left-button.getBoundingClientRect().left)<2
            },[await cover.elementHandle(),n-1])
            assert.ok(await button(n===1?'다음 장소 사진':'이전 장소 사진').isEnabled())
            assert.equal(await group.locator(n===1?'[aria-label="이전 장소 사진"]':'[aria-label="다음 장소 사진"]').getAttribute('aria-disabled'),'true')
        }
        await selected(1)
        const viewports=mobile?[[390,844],[719,844],[360,640],[360,844]]:[720,768,1024,1440,1920].map(width=>[width,950])
        for (const [width,height] of viewports) {
            await page.setViewportSize({width,height})
            await selected(1)
            const state=await frame()
            assert.equal(state.full,width<720)
            assert.equal(state.radius,width<720?0:27)
            const geometry=await group.evaluate(el=>{
                const info=el.nextElementSibling, dialog=el.closest('dialog')
                const style=getComputedStyle(info)
                const photo=el.getBoundingClientRect()
                return {width:photo.width,height:photo.height,gap:info.getBoundingClientRect().top-photo.bottom,
                    square:parseFloat(style.borderTopLeftRadius)===0 && parseFloat(style.borderTopRightRadius)===0,
                    overflow:dialog.scrollWidth-dialog.clientWidth}
            })
            const limit=Math.max(180,height*(width<720?0.5:0.45))
            const expected=Math.min(geometry.width*0.9,limit)
            assert.ok(Math.abs(geometry.height-expected)<1,`${width}×${height}: expected ${expected}, got ${geometry.height}`)
            assert.ok(geometry.gap>=-1 && geometry.square && geometry.overflow<=1,width+' '+JSON.stringify(geometry))
            console.log('PASS photo and flat unoverlapped details',width)
        }
        if (mobile) {
            const cdp=await page.context().newCDPSession(page)
            const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
            const swipe=async horizontal=>{
                const box=await cover.boundingBox()
                const point=t=>({x:box.x+box.width*(horizontal ? .8-.6*t : .5),y:box.y+box.height*(horizontal ? .5 : .8-.6*t)})
                await touch('touchStart',point(0))
                for(let i=1;i<=12;i++){
                    await touch('touchMove',point(i/12))
                    await page.waitForTimeout(15)
                }
                await touch('touchEnd')
            }
            await swipe(true)
            await selected(2)
            assert.equal(await viewer.count(),0)
            await cover.tap()
            await viewer.getByText('2 / 2',{exact:true}).waitFor()
            await button('이전 사진').tap()
            await viewer.getByText('1 / 2',{exact:true}).waitFor()
            await button('사진 닫기').tap()
            await viewer.waitFor({state:'hidden'})
            await selected(1)
            assert.ok(await cover.evaluate(el=>el===document.activeElement))
            const before=await dialog.evaluate(el=>el.scrollTop)
            const edges=dialog.evaluate(async el=>{
                const photo=el.querySelector('[aria-roledescription="캐러셀"] button')
                const failures=[]
                let moved=false, start=el.scrollTop
                for(let frame=0;frame<35;frame++){
                    await new Promise(requestAnimationFrame)
                    const box=el.getBoundingClientRect()
                    const style=getComputedStyle(el)
                    if (el.scrollTop>start+2) moved=true
                    const edge=(x,y)=>{
                        const target=document.elementFromPoint(x,y)
                        return el!==target && el.contains(target)
                    }
                    const filled=[box.left+2,box.right-2].every(x=>edge(x,box.top+2) && edge(x,box.top+25))
                    if (!filled || style.borderTopLeftRadius!=='0px' || style.borderTopRightRadius!=='0px'
                        || getComputedStyle(photo).transform!=='none') failures.push(frame)
                }
                return {moved,failures}
            })
            await swipe(false)
            assert.deepEqual(await edges,{moved:true,failures:[]})
            await page.waitForFunction(([el,y])=>el.scrollTop>y+20,[await dialog.elementHandle(),before])
            assert.equal(await viewer.count(),0)
            await selected(1)
            console.log('PASS touch swipe, viewer sync, focus restoration and vertical scrolling')
        } else {
            await button('다음 장소 사진').click()
            await selected(2)
            await button('이전 장소 사진').click()
            await selected(1)
            await cover.press('ArrowRight')
            await selected(2)
            await cover.press('ArrowLeft')
            await selected(1)
            await cover.press('End')
            await selected(2)
            await cover.press('Home')
            await selected(1)
            await cover.press('Enter')
            await viewer.getByText('1 / 2',{exact:true}).waitFor()
            await page.keyboard.press('ArrowRight')
            await viewer.getByText('2 / 2',{exact:true}).waitFor()
            await page.keyboard.press('Escape')
            await viewer.waitFor({state:'hidden'})
            await selected(2)
            assert.ok(await cover.evaluate(el=>el===document.activeElement))
            console.log('PASS buttons, keyboard, reduced motion and viewer sync')
        }
        if (mobile) {
            for (const screen of ['detail','waiting','photo']) {
                await page.goto(url.replace('screen=compare','screen='+screen))
                await page.getByText(/둘 다 후기를 남기면 함께 볼 수 있어요|의 후기 대기 중|내 후기를 남길 차례예요/).first().waitFor()
                const state=await frame()
                const hasReview=screen!=='detail'
                assert.deepEqual(state,{radius:hasReview?0:27,full:hasReview,grip:!hasReview})
                if (screen==='photo') {
                    assert.equal(await group.count(),0)
                    assert.equal(await dialog.locator('article').count(),0)
                }
            }
            console.log('PASS no reviews sheet, own or partner review full-screen, hidden photo stays private')
        }
        assert.deepEqual(errors,[])
        await page.close()
    }
} finally {
    await browser.close()
}
