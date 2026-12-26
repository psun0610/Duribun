import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(45000)
    const cdp=await page.context().newCDPSession(page)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const offline=process.argv.includes('--offline')
    let tiles=0
    page.on('response',response=>{
        if (response.status()===200 && response.url().includes('/api/tiles/')) tiles++
    })
    if (offline) {
        // Keep the real map, region geometry and camera. Replace only the remote background tiles.
        await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    }
    const url='http://127.0.0.1:'+(process.env.PORT||3276)+'/dev/v2-qa?screen='
    await page.goto(url+'home')
    const home=page.getByRole('region',{name:'최근 방문'})
    const button=name=>page.getByRole('button',{name,exact:true})
    const canvas=home.locator('[aria-label="최근 방문 지도"]')
    const walker=button('두리 쓰다듬기')
    const pin=button('소담 상세 보기')
    const other=button('연남 책방 상세 보기')
    const reset=button('최근 방문으로 돌아가기')
    await walker.waitFor()
    await home.locator('[data-skeleton=map]').waitFor({state:'hidden'})
    // Same development-only component ref as verify-map-motion.mjs.
    const map=await canvas.evaluateHandle(node=>{
        const key=Object.keys(node).find(k=>k.startsWith('__reactFiber'))
        for (let owner=node[key];owner;owner=owner.return) {
            for (let hook=owner.memoizedState;hook;hook=hook.next) {
                const ref=hook.memoizedState?.current
                if (ref?.getContainer?.()===node && ref.project) return ref
            }
        }
        throw Error('Missing MapLibre instance')
    })
    const camera=async()=>map.evaluate(m=>[...m.getCenter().toArray(),m.getZoom()])
    const matches=async expected=>{
        await page.waitForFunction(([m,expected])=>!m.isMoving() &&
            [...m.getCenter().toArray(),m.getZoom()].every((value,i)=>Math.abs(value-expected[i])<.00001),[map,expected])
    }
    const initial=[126.914,37.5516,14.5]
    await matches(initial)
    if (!offline) assert.ok(tiles>0,'No home background tile loaded')
    await other.tap()
    const dialog=page.locator('dialog[open]')
    await dialog.getByRole('heading',{name:'연남 책방',exact:true}).waitFor()
    await dialog.getByRole('button',{name:'닫기'}).first().click()
    await dialog.waitFor({state:'hidden'})
    assert.equal(await other.getAttribute('data-selected'),'true')
    assert.equal(await home.locator('strong').innerText(),'연남 책방')
    await matches(initial)
    console.log('PASS latest position, other pin opens immediately, detail return')
    await button('지도 확대').tap()
    await matches([initial[0],initial[1],15.5])
    await button('지도 축소').tap()
    await matches(initial)
    await walker.tap()
    assert.equal(await walker.getAttribute('data-reaction'),'tap')
    await page.waitForFunction(el=>!el.dataset.reaction,await walker.elementHandle())
    await walker.press('ArrowRight')
    assert.equal(await walker.getAttribute('data-reaction'),'pet')
    await page.waitForFunction(el=>!el.dataset.reaction,await walker.elementHandle())
    await matches(initial)
    const at=async locator=>{
        const b=await locator.boundingBox()
        return {x:b.x+b.width/2,y:b.y+b.height/2}
    }
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const gesture=async (target,pinch)=>{
        const {x,y}=await at(target)
        for(let i=0;i<=10;i++) {
            await touch(i?'touchMove':'touchStart',pinch?
                [{x:x-i*3,y,id:1},{x:x+60+i*3,y,id:2}]:[{x:x+i*6,y:y-i,id:1}])
            await page.waitForTimeout(20)
        }
        await touch('touchEnd',[])
        await page.waitForTimeout(580)
        await page.waitForFunction(m=>!m.isMoving(),map)
        assert.equal(await dialog.count(),0)
        assert.equal(await walker.getAttribute('data-reaction'),null)
        assert.equal(await page.evaluate(()=>visualViewport.scale),1)
    }
    for (const target of [pin,walker]) {
        await gesture(target,true)
        assert.ok((await camera())[2]>14.6,'pinch did not zoom')
        await reset.tap()
        await matches(initial)
    }
    console.log('PASS buttons, greeting, petting, pinch on photo and walker')
    await gesture(pin,false)
    const moved=await camera()
    assert.ok(Math.abs(moved[0]-initial[0])>.0001)
    await button('지도').tap()
    await page.locator('[aria-label="확대할 수 있는 전국 지도"] [data-atlas=region]').first().waitFor()
    await button('홈').tap()
    await matches(moved)
    await reset.tap()
    await matches(initial)
    assert.equal(await home.locator('strong').innerText(),'소담')
    await button('전국 지도').tap()
    const seoul=home.getByRole('button',{name:'서울 지역 확대',exact:true})
    await seoul.waitFor()
    const labels=home.locator('[data-atlas=region]')
    assert.equal(await labels.count(),17)
    assert.ok(await labels.evaluateAll(nodes=>nodes.every(node=>{
        const r=node.getBoundingClientRect()
        return node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })),'A region label is covered')
    await seoul.tap()
    const group=home.locator('[data-atlas=group]')
    await group.waitFor()
    assert.equal(await group.innerText(),'3')
    await group.tap()
    await other.waitFor()
    await reset.tap()
    await matches(initial)
    assert.deepEqual(errors,[])
    console.log('PASS photo pan, independent tabs, national view, area, cluster, recent return')
} finally {
    await browser.close()
}
