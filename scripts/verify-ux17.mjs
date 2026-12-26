import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'

const regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ')
const site='http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=map'

// Only read the mounted dev map. Use actual taps, drags and pinches for camera changes.
const instance=node=>{
    const key=Object.keys(node).find(k=>k.startsWith('__reactFiber'))
    for(let owner=node[key];owner;owner=owner.return) {
        for(let hook=owner.memoizedState;hook;hook=hook.next) {
            const ref=hook.memoizedState?.current
            if(ref?.getContainer?.()===node && ref.project) return ref
        }
    }
    throw Error('No local map')
}

const probe=map=>{
    const initial=map.getZoom()
    const frames=[]
    const render=()=>frames.push(map.getZoom())
    map.on('render',render)
    return ()=>{
        map.off('render',render)
        const final=map.getZoom()
        const intermediate=new Set(frames.filter(z=>Math.abs(z-initial)>.001 && Math.abs(z-final)>.001)
            .map(z=>z.toFixed(3))).size
        return {initial,final,intermediate,minimum:Math.min(...frames,initial,final)}
    }
}

const checkMouse=async browser=>{
    const page=await browser.newPage()
    const button=name=>page.getByRole('button',{name,exact:true})
    const label=button('대구 지역 확대')
    await page.goto(site)
    await label.waitFor()
    const map=await page.locator('[aria-label="확대할 수 있는 전국 지도"]').evaluateHandle(instance)
    for(const [width,height] of [[1265,712],[1280,720]]) {
        await page.setViewportSize({width,height})
        await page.waitForTimeout(300)
        for(const reducedMotion of ['reduce','no-preference']) {
            await page.emulateMedia({reducedMotion})
            await label.waitFor()
            await page.waitForFunction(m=>m.loaded() && !m.isMoving(),map)
            const before=await label.boundingBox()
            await page.mouse.move(before.x+before.width/2,before.y+before.height/2)
            await page.mouse.down()
            // A global :active transform must not override the marker's anchor.
            await page.waitForTimeout(770)
            const down=await label.boundingBox()
            await page.mouse.up()
            const delta=Math.hypot(down.x-before.x,down.y-before.y)
            console.log('mouse',width,reducedMotion,'anchor shift',delta)
            assert.ok(delta<.5,'Pressed region moved away from the mouse')
            await page.locator('[aria-label="지역 이동"] button[aria-pressed=true]')
                .filter({hasText:/^대구$/}).waitFor({timeout:5000})
            await button('전국으로 돌아가기').click()
        }
    }
    await page.close()
}

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        reducedMotion:'no-preference'})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.goto(site)
    const session=await page.context().newCDPSession(page)
    const button=name=>page.getByRole('button',{name,exact:true})
    const capture=async name=>{
        if(process.env.QA_CAPTURE_DIR) await page.screenshot({path:join(process.env.QA_CAPTURE_DIR,name+'.png')})
    }
    const canvas=page.locator('[aria-label="확대할 수 있는 전국 지도"]')
    const labels=page.locator('[data-atlas=region]')
    const groups=page.locator('[data-atlas=group]')
    const checked=async name=>{
        await page.waitForFunction(name=>[...document.querySelectorAll('button[aria-pressed=true]')]
            .some(node=>node.textContent.trim()===name),name,{timeout:5000})
    }
    await canvas.locator('canvas').waitFor()
    const map=await canvas.evaluateHandle(instance)
    const settled=()=>page.waitForFunction(m=>m.loaded() && !m.isMoving(),map)
    const move=async(name,action,mode='normal')=>{
        await settled()
        const finish=await map.evaluateHandle(probe)
        await action()
        await checked(name)
        await settled()
        const stats=await finish.evaluate(end=>end())
        await finish.dispose()
        console.log(name,mode,stats)
        assert.ok(Math.abs(stats.initial-stats.final)>.1,'Camera never changed')
        if(mode==='reduced') assert.equal(stats.intermediate,0)
        else assert.ok(stats.intermediate>=2,'Expected rendered intermediate zooms')
        if(mode==='far') assert.ok(stats.minimum<Math.min(stats.initial,stats.final)-.05)
        return stats.final
    }
    const nationwide=()=>button('전국으로 돌아가기').tap()
    const overview=async()=>{
        await checked('전국')
        await labels.first().waitFor()
        await settled()
        assert.equal(await groups.count(),0)
        assert.equal(await page.locator('button[data-region][data-lng]').count(),0)
        for(const [region,n] of [['서울',12],['경북',3],['대구',9]]) await button(region+' '+n+'곳 보기').waitFor()
    }
    await overview()
    // Every label must have a tappable center, including at the compact tablet breakpoint.
    for(const width of [360,768,1024,1440,1920,390]) {
        await page.setViewportSize({width,height:width<720?844:940})
        await page.waitForFunction(m=>m.getCanvas().clientWidth===m.getContainer().clientWidth,map)
        await page.waitForTimeout(250)
        await settled()
        await canvas.scrollIntoViewIfNeeded()
        const layout=await page.evaluate(()=>{
            const tabs=[...document.querySelectorAll('button[aria-pressed]')].map(node=>node.textContent.trim())
            const names=[...document.querySelectorAll('[data-atlas=region]')]
            const blocked=names.filter(node=>{
                const r=node.getBoundingClientRect()
                return !node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            }).map(node=>node.textContent)
            return {tabs,labels:names.map(node=>node.textContent.trim()),blocked,
                overflow:document.documentElement.scrollWidth-innerWidth}
        })
        console.log('width',width,'labels',layout.labels.length,'blocked',layout.blocked)
        await capture('overview-'+width)
        assert.deepEqual(regions.filter(name=>!layout.tabs.includes(name)),[])
        assert.deepEqual(layout.labels.sort(),[...regions].sort())
        assert.deepEqual(layout.blocked,[])
        assert.ok(layout.overflow<=1)
        if(width===360) {
            await page.emulateMedia({reducedMotion:'reduce'})
            const zooms={}
            for(const region of regions) {
                await button(region).tap()
                await checked(region)
                zooms[region]=+(await map.evaluate(m=>m.getZoom())).toFixed(3)
            }
            console.log('360px region zooms',zooms)
            assert.ok(Math.min(...Object.values(zooms))>=7)
            await nationwide()
            await overview()
            await page.emulateMedia({reducedMotion:'no-preference'})
        }
    }
    const daegu=await move('대구',()=>button('대구').tap())
    assert.ok(daegu<11.65,'Region shortcut skipped directly to the place')
    const neighbors=async()=>{
        await button('대구 9곳 확대').waitFor()
        await button('경북 3곳 확대').waitFor()
        assert.equal(await page.locator('article strong').filter({hasText:'동성로 산책'}).count(),9)
        assert.equal(await page.locator('article strong').filter({hasText:'경산 산책'}).count(),3)
    }
    await neighbors()
    await capture('daegu')
    await move('서울',()=>button('서울').tap(),'far')
    await move('전국',nationwide)
    await overview()

    // Find a real polygon tap target outside labels and controls.
    const area=await map.evaluate(m=>{
        const c=m.getContainer().getBoundingClientRect()
        for(let y=70;y<c.height-45;y+=6) for(let x=28;x<c.width-48;x+=6) {
            if(document.elementFromPoint(c.x+x,c.y+y)!==m.getCanvas()) continue
            const features=m.queryRenderedFeatures([x,y],{layers:['area-visits']})
            if(features[0]?.properties.region==='경북') return {x:c.x+x,y:c.y+y}
        }
    })
    assert.ok(area,'No unoccluded point in 경북')
    await move('경북',()=>page.touchscreen.tap(area.x,area.y))
    await move('전국',nationwide)
    await move('대구',()=>button('대구 지역 확대').tap())
    await neighbors()

    const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
    const gesture=async(pinch)=>{
        await canvas.scrollIntoViewIfNeeded()
        const box=await canvas.boundingBox()
        const x=box.x+box.width/2,y=box.y+box.height/2
        const events=await map.evaluateHandle(m=>{
            let count=0
            const moved=()=>count++
            m.on('movestart',moved)
            return ()=>{m.off('movestart',moved);return count}
        })
        for(let i=0;i<=15;i++){
            const gap=115-6*i
            const pts=pinch?[{x:x-gap,y,id:1},{x:x+gap,y,id:2}]:[{x:x+53-i*6,y:y-82,id:1}]
            await send(i?'touchMove':'touchStart',pts)
            await page.waitForTimeout(20)
        }
        await page.waitForTimeout(240)
        await send('touchEnd',[])
        await settled()
        await page.waitForTimeout(300)
        const moves=await events.evaluate(end=>end())
        await events.dispose()
        assert.equal(moves,1,'Auto tab triggered a second camera move')
    }
    await gesture(false)
    await checked('경북')
    await neighbors()
    await capture('border')
    for(let i=0;i<3 && await button('전국').getAttribute('aria-pressed')!=='true';i++) {
        await gesture(true)
        console.log('pinch',await map.evaluate(m=>[m.getZoom(),m.getCenter().toArray()]))
    }
    await overview()
    console.log('PASS automatic border transition and pinch return')

    await page.emulateMedia({reducedMotion:'reduce'})
    await move('대구',()=>button('대구 9곳 보기').tap(),'reduced')
    await neighbors()
    await move('전국',nationwide,'reduced')
    await move('대구',()=>button('대구').tap(),'reduced')
    await button('대구 9곳 확대').tap()
    await settled()
    assert.ok(await map.evaluate(m=>m.getZoom())>daegu+.2)
    const pin=page.getByRole('button',{name:/^동성로 산책 [0-9]+ 상세 보기$/}).first()
    await pin.waitFor()
    await pin.tap()
    await page.getByRole('dialog').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS group zoom and place detail')
    await page.close()
    await checkMouse(browser)
} finally {
    await browser.close()
}
