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
    const home=page.getByRole('region',{name:'우리 동네'})
    const button=name=>page.getByRole('button',{name,exact:true})
    const canvas=home.locator('[aria-label="우리 동네 지도"]')
    const walker=button('두리 쓰다듬기')
    const pin=button('소담 상세 보기')
    const other=button('연남 책방 상세 보기')
    const reset=button('우리 동네로 돌아가기')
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
    const initial=[(126.914+126.9105+126.9164)/3,(37.5516+37.5492+37.5478)/3,13.25]
    await matches(initial)
    if (!offline) assert.ok(tiles>0,'No home background tile loaded')
    await other.tap()
    const dialog=page.locator('dialog[open]')
    await dialog.getByText('연남 책방',{exact:true}).first().waitFor()
    await dialog.getByRole('button',{name:'뒤로'}).first().click()
    await dialog.waitFor({state:'hidden'})
    assert.equal(await other.getAttribute('data-selected'),'true')
    assert.equal(await button('전국 지도').count(),0)
    assert.equal(await page.getByRole('button',{name:/^지도 (확대|축소)$/}).count(),0)
    await matches(initial)
    console.log('PASS neighborhood center, other pin opens immediately, detail return')
    const keyboard=canvas.locator('canvas.maplibregl-canvas')
    await keyboard.press('Equal')
    await matches([initial[0],initial[1],initial[2]+1])
    await keyboard.press('Minus')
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
        assert.ok((await camera())[2]>initial[2]+0.1,'pinch did not zoom')
        await reset.tap()
        await matches(initial)
    }
    console.log('PASS keyboard, greeting, petting, pinch on photo and walker')
    await gesture(pin,false)
    const moved=await camera()
    assert.ok(Math.abs(moved[0]-initial[0])>.0001)
    await button('지도').tap()
    await page.locator('[aria-label="확대할 수 있는 전국 지도"] [data-atlas=region]').first().waitFor()
    await button('지역 선택, 전국').waitFor()
    await button('지도 안내').waitFor()
    const source=page.getByRole('complementary',{name:'지도 출처'})
    await source.getByRole('link',{name:'© OpenMapTiles'}).waitFor()
    assert.equal(await source.getByText(/SGIS|OpenFreeMap/).count(),0)
    assert.equal(await page.getByRole('button',{name:/^지도 (확대|축소)$/}).count(),0)
    await button('지도 출처 자세히 보기').tap()
    const credits=page.getByRole('dialog',{name:'지도 출처'})
    const license=credits.getByRole('link',{name:'행정 경계 SGIS / vuski 가공'})
    assert.equal(await license.getAttribute('href'),'/maps/ux17/credits.txt')
    await credits.getByRole('link',{name:'OpenFreeMap'}).waitFor()
    await credits.getByRole('link',{name:'© OpenStreetMap'}).waitFor()
    await credits.getByRole('button',{name:'닫기'}).tap()
    await credits.waitFor({state:'hidden'})
    await button('홈').tap()
    await matches(moved)
    await reset.tap()
    await matches(initial)
    assert.equal(await pin.getAttribute('data-selected'),'true')
    for (let step=0;step<6;step++) await keyboard.press('Shift+Minus')
    await page.waitForFunction(m=>!m.isMoving() && m.getZoom()===m.getMinZoom(),map)
    // Zooming out preserves the visit's centre. Drag the whole country into view.
    const delta=await map.evaluate(m=>m.project(m.getCenter()).sub(m.project([127.62,35.74])))
    const box=await keyboard.boundingBox()
    const x=box.x+box.width*.84, y=box.y+box.height*.8
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+delta.x,y+delta.y,{steps:10})
    await page.waitForTimeout(230)
    await page.mouse.up()
    await page.waitForFunction(m=>!m.isMoving(),map)
    const seoul=home.getByRole('button',{name:/^서울.*지역 (선택|확대)$/})
    await seoul.waitFor()
    const labels=home.locator('[data-atlas=region]')
    assert.equal(await labels.evaluateAll(nodes=>new Set(nodes.flatMap(n=>n.ariaLabel.split(' 지역 ')[0].split(', '))).size),17)
    assert.ok(await labels.evaluateAll(nodes=>nodes.every(node=>{
        const r=node.getBoundingClientRect()
        return node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })),'A region label is covered')
    const grouped=await seoul.getAttribute('aria-haspopup')
    await seoul.tap()
    if(grouped) await button('서울').tap()
    const group=home.locator('[data-atlas=group]')
    await group.waitFor()
    assert.equal(await group.innerText(),'3')
    await group.tap()
    await other.waitFor()
    await reset.tap()
    await matches(initial)
    assert.deepEqual(errors,[])
    console.log('PASS photo pan, independent tabs, national view, area, cluster, neighborhood return')
} finally {
    await browser.close()
}
