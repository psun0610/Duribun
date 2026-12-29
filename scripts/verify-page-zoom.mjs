import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { chooseRegion } from './choose-option.mjs'

const isWebKit=process.argv.includes('--webkit')
const browser=isWebKit ? await webkit.launch() : await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const session=isWebKit?null:await page.context().newCDPSession(page)
    const origin='http://127.0.0.1:'+(process.env.PORT || 3236)
    const open=screen=>page.goto(origin+'/dev/v2-qa?screen='+screen)
    const button=name=>page.getByRole('button',{name,exact:true})
    const scale=()=>page.evaluate(()=>visualViewport.scale)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const gesture=async(type,x,y)=>{
        for(let i=0;i<=10;i++) {
            const d=34+6*i
            const touchPoints=type==='pinch'?[{x:x-d,y,id:1},{x:x+d,y,id:2}]
                :[{x:x-(type==='scroll'?0:12*i),y:y-(type==='scroll'?17*i:0),id:1}]
            await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints})
            await page.waitForTimeout(22)
        }
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        await page.waitForTimeout(550)
    }
    const twice=async(x,y)=>{
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(65)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(480)
    }
    const verify=async name=>{
        const value=await scale()
        console.log(name,'visualViewport.scale',value)
        assert.ok(Math.abs(value-1)<.01)
    }
    if(session){
        // Positive control: verify this browser actually scales an unrestricted page.
        await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><body style="height:200vh">test')
        await gesture('pinch',195,400)
        console.log('control',await scale())
        assert.ok(await scale()>1.2)
    }
    await open('home')
    await button('장소 추가').waitFor()
    await twice(7,365)
    if(session) await gesture('pinch',195,400)
    await verify('home')
    assert.ok(await button('장소 추가').evaluate(root=>{
        return !root.dispatchEvent(new Event('gesturestart',{bubbles:true,cancelable:true})) &&
            root.dispatchEvent(new KeyboardEvent('keydown',{key:'+',ctrlKey:true,bubbles:true,cancelable:true}))
    }))
    await open('map')
    await page.locator('[data-atlas=region]').first().waitFor()
    const map=page.locator('[aria-label="확대할 수 있는 전국 지도"]')
    const box=await map.boundingBox()
    const ref=await map.evaluateHandle(node=>{
        const key=Object.keys(node).find(k=>k.startsWith('__reactFiber'))
        for(let owner=node[key];owner;owner=owner.return){
            for(let hook=owner.memoizedState;hook;hook=hook.next){
                const value=hook.memoizedState?.current
                if(value?.getContainer?.()===node && value.project) return value
            }
        }
        throw Error('Missing MapLibre ref')
    })
    const zoom=()=>ref.evaluate(m=>m.getZoom())
    const x=box.x+box.width*.35,y=box.y+box.height*.64
    if(session){
        const before=await zoom()
        await gesture('pinch',x,y)
        console.log('map pinch',before,await zoom())
        assert.ok(await zoom()>before+.1)
        const center=await ref.evaluate(m=>m.getCenter().toArray())
        await gesture('swipe',box.x+box.width*.68,y)
        assert.ok(await ref.evaluate((m,c)=>m.project(c).dist(m.project(m.getCenter()))>10,center))
        const beforeTap=await zoom()
        await twice(box.x+box.width*.2,box.y+box.height*.34)
        console.log('map double tap',beforeTap,await zoom())
        assert.ok(await zoom()>beforeTap+.2)
        await verify('map')
    }
    if(await button('전국으로 돌아가기').isVisible()) await button('전국으로 돌아가기').tap()
    await button('지역 선택, 전국').waitFor()
    await page.waitForTimeout(1200)
    if(session){
        await gesture('pinch',195,640)
        await verify('list')
        await gesture('scroll',195,665)
        const scroll=await page.evaluate(()=>scrollY)
        console.log('scroll',scroll)
        assert.ok(scroll>30)
    }
    await open('add')
    await button('다녀온 곳 기록').tap()
    await chooseRegion(page,'대구')
    const search=page.getByRole('textbox',{name:'장소명',exact:true})
    await search.tap()
    await search.fill('골목 식당')
    assert.ok(await search.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16))
    await button('주소 검색하기').tap()
    await page.getByRole('region',{name:'장소 검색 결과'}).getByText('골목 식당',{exact:true}).tap()
    await button('지도 보기').tap()
    await page.locator('dialog[open] canvas').waitFor()
    await verify('focus and register')
    await open('compare')
    await button('사진 크게 보기 2장').tap()
    await page.getByText('1 / 2',{exact:true}).waitFor()
    if(session){
        await gesture('pinch',195,400)
        await gesture('swipe',258,400)
    } else await button('다음 사진').tap()
    await page.getByText('2 / 2',{exact:true}).waitFor()
    await verify('photo')
    await button('사진 닫기').tap()
    await button('사진 닫기').waitFor({state:'hidden'})
    await verify('detail')
    assert.deepEqual(errors,[])
} finally {
    await browser.close()
}
