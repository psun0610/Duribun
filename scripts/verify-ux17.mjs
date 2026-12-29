import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright'

const regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ')
const regionsOnly=process.argv.includes('--regions-only')
const site='http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=map'

async function checkRegionTargets(page,labels,capture,width) {
    const found=[]
    const dialog=page.getByRole('dialog',{name:'지역 선택'})
    const count=await labels.count()
    for(let i=0;i<count;i++){
        const target=labels.nth(i)
        if(await target.getAttribute('aria-haspopup')!=='dialog'){
            found.push((await target.innerText()).trim())
            await target.tap({trial:true})
            continue
        }
        await target.tap()
        await dialog.waitFor()
        const names=(await target.getAttribute('aria-label')).replace(/ 지역 선택$/,'').split(', ')
        assert.ok(names.length>1)
        await capture('region-options-'+width+'-'+i)
        for(const name of names){
            const option=dialog.getByRole('button',{name,exact:true})
            await option.tap({trial:true})
            found.push((await option.innerText()).trim())
        }
        await page.keyboard.press('Escape')
        await dialog.waitFor({state:'hidden'})
    }
    assert.deepEqual(found.sort(),[...regions].sort())
    console.log(width,'accessible regions',found.length)
}

// Only read the mounted dev map. Use actual taps, drags, pinches and keys for camera changes.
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
            await button('지역 선택, 대구').waitFor({timeout:5000})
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
    if(regionsOnly){
        page.setDefaultTimeout(90000)
        await page.route('**/*',route=>route.request().url().startsWith(new URL(site).origin+'/')?route.continue():route.abort())
    }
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
        await button('지역 선택, '+name).waitFor({timeout:5000})
        assert.equal((await button('지역 선택, '+name).textContent()).trim(),name)
        await page.locator('h2').filter({hasText:name==='전국'?'전국 발자국':'화면 안의 장소'}).waitFor()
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
    const choose=async name=>{
        await page.getByRole('button',{name:/^지역 선택, /}).tap()
        const dialog=page.getByRole('dialog',{name:'지역 선택'})
        await dialog.getByRole('button',{name:new RegExp('^'+name)}).tap()
        await dialog.waitFor({state:'hidden'})
    }
    const nationwide=async()=>await button('전국으로 돌아가기').isVisible()
        ? button('전국으로 돌아가기').tap() : choose('전국')
    const overview=async()=>{
        await checked('전국')
        await labels.first().waitFor()
        await settled()
        assert.equal(await groups.count(),0)
        assert.equal(await page.locator('button[data-region][data-lng]').count(),0)
        if(await button('3개 지역 보기').isVisible()) await button('3개 지역 보기').tap()
        for(const [region,n] of [['서울',12],['경북',3],['대구',9]]) await button(region+' '+n+'곳 보기').waitFor()
    }
    if(regionsOnly) await labels.first().waitFor()
    else await overview()
    // Every label must have a tappable center, including at the compact tablet breakpoint.
    for(const width of [360,768,1024,1440,1920,390]) {
        await page.setViewportSize({width,height:width<720?844:940})
        await page.waitForFunction(m=>m.getCanvas().clientWidth===m.getContainer().clientWidth,map)
        await page.waitForTimeout(250)
        if(!regionsOnly) await settled()
        await canvas.scrollIntoViewIfNeeded()
        const layout=await page.evaluate(()=>{
            const names=[...document.querySelectorAll('[data-atlas=region]')]
            const blocked=names.filter(node=>{
                const r=node.getBoundingClientRect()
                return !node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            }).map(node=>node.textContent)
            return {labels:names.map(node=>node.textContent.trim()),blocked,
                overflow:document.documentElement.scrollWidth-innerWidth}
        })
        console.log('width',width,'labels',layout.labels.length,'blocked',layout.blocked)
        await capture('overview-'+width)
        await checkRegionTargets(page,labels,capture,width)
        await button('지역 선택, 전국').tap()
        const dialog=page.getByRole('dialog',{name:'지역 선택'})
        await dialog.waitFor()
        const options=await dialog.locator('button[aria-pressed]').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent))
        assert.deepEqual(regions.filter(name=>!options.includes(name)),[])
        await page.keyboard.press('Escape')
        await dialog.waitFor({state:'hidden'})
        assert.deepEqual(layout.blocked,[])
        assert.ok(layout.overflow<=1)
        if(width===360 && !regionsOnly) {
            await page.emulateMedia({reducedMotion:'reduce'})
            const zooms={}
            for(const region of regions) {
                await choose(region)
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
    if(regionsOnly) {
        assert.deepEqual(errors,[])
        console.log('Region targets passed')
    } else {
    const daegu=await move('대구',()=>choose('대구'))
    assert.ok(daegu<11.65,'Region shortcut skipped directly to the place')
    const neighbors=async()=>{
        await button('대구 9곳 확대').waitFor()
        await button('경북 3곳 확대').waitFor()
        assert.equal(await page.locator('article strong').filter({hasText:'동성로 산책'}).count(),9)
        assert.equal(await page.locator('article strong').filter({hasText:'경산 산책'}).count(),3)
    }
    await neighbors()
    await capture('daegu')
    await move('서울',()=>choose('서울'),'far')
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
    const gesture=async(points)=>{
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
            const pts=points(x,y,i)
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
    const pinch=(start,step)=>gesture((x,y,i)=>{
        const gap=start+step*i
        return [{x:x-gap,y,id:1},{x:x+gap,y,id:2}]
    })
    await gesture((x,y,i)=>[{x:x+53-i*6,y:y-82,id:1}])
    await checked('경북')
    await neighbors()
    await capture('border')
    await pinch(115,-6)
    const after=await map.evaluate(m=>({zoom:m.getZoom(),jeju:m.project([126.5,33.4]).y,
        bottom:m.getContainer().clientHeight}))
    console.log('pinch return',after)
    assert.ok(after.zoom<6.5 && after.jeju>after.bottom)
    await overview()
    console.log('PASS automatic border transition and pinch return')

    // The exact same intermediate zoom must preserve the mode we came from.
    await nationwide()
    await settled()
    await canvas.locator('canvas').press('Equal')
    await settled()
    const [dx,dy]=await map.evaluate(m=>{
        const city=m.project([127.3845,36.3504]),center=m.project(m.getCenter())
        return [center.x-city.x,center.y-city.y]
    })
    await gesture((x,y,i)=>[{x:x-110+dx*i/15,y:y-90+dy*i/15,id:1}])
    await overview()
    await pinch(62,2.5)
    const mid=await map.evaluate(m=>({zoom:m.getZoom(),error:m.project(m.getCenter()).dist(m.project([127.3845,36.3504]))}))
    console.log('Daejeon wide',mid)
    assert.ok(mid.zoom>=6.5 && mid.zoom<6.98 && mid.error<3)
    await overview()
    await capture('daejeon-wide')
    await canvas.locator('canvas').press('Equal')
    await checked('대전')
    await settled()
    assert.ok(await map.evaluate(m=>m.getZoom())>=6.98)
    assert.equal(await labels.count(),0)
    await canvas.locator('canvas').press('Minus')
    await settled()
    await checked('대전')
    assert.ok(Math.abs(await map.evaluate(m=>m.getZoom())-mid.zoom)<.01)
    assert.equal(await labels.count(),0)
    await capture('daejeon-regional')
    const visible=await page.locator('article:visible strong').count()
    const total=await groups.evaluateAll(nodes=>nodes.reduce((sum,node)=>sum+Number(node.textContent),0))
    console.log('Daejeon regional',visible,total)
    assert.equal(total,visible)
    assert.ok(total>0)
    await canvas.locator('canvas').press('Minus')
    await settled()
    await overview()
    console.log('PASS same Daejeon center and zoom, tab and markers follow direction')

    await page.emulateMedia({reducedMotion:'reduce'})
    await move('대구',()=>button('대구 9곳 보기').tap(),'reduced')
    await neighbors()
    await move('전국',nationwide,'reduced')
    await move('대구',()=>choose('대구'),'reduced')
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
    }
} finally {
    await browser.close()
}
