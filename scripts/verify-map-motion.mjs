import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const session = await page.context().newCDPSession(page)
    const errors = []
    let tiles = 0
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => { if (r.ok() && r.url().includes('/api/tiles/')) tiles++ })
    await page.goto('http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=map')
    const canvas = page.locator('[aria-label="확대할 수 있는 전국 지도"]')
    await canvas.locator('canvas').waitFor()
    // Read the dev component's existing ref. No test global or code in the shipped app.
    const map = await canvas.evaluateHandle(node => {
        const key = Object.keys(node).find(k => k.startsWith('__reactFiber'))
        for (let owner=node[key]; owner; owner=owner.return) {
            for (let hook=owner.memoizedState; hook; hook=hook.next) {
                const ref=hook.memoizedState?.current
                if (ref?.getContainer?.()===node && ref.project) return ref
            }
        }
        throw Error('Local MapLibre ref missing')
    })
    const results = []
    for (const area of ['전국','서울']) {
        if (area==='서울') {
            await page.getByRole('button',{name:'서울 지역 확대',exact:true}).click()
            await page.getByRole('button',{name:'서울 3곳 확대'}).waitFor()
        } else await page.locator('[data-atlas=region]').first().waitFor()
        // Start gestures on an interactive marker rather than the bare canvas.
        const marker=area==='전국'?page.locator('[data-atlas=region]').filter({hasText:'대전'}).first()
            :page.getByRole('button',{name:'서울 3곳 확대'})
        for(const input of ['wheel','pinch']){
            await page.waitForFunction(m=>!m.isMoving(),map)
            const before=await map.evaluate(m=>({center:m.getCenter().toArray(),zoom:m.getZoom()}))
            const {x,y}=await marker.evaluate(el=>{
                const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
                if(!el.contains(document.elementFromPoint(x,y))) throw Error('Marker is covered')
                return {x,y}
            })
            if(input==='wheel'){
                await page.mouse.move(x,y)
                await page.mouse.wheel(0,-120)
            }else{
                for(let i=0;i<10;i++){
                    await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
                        touchPoints:[{x:x-i*3,y,id:1},{x:x+60+i*3,y,id:2}]})
                    await page.waitForTimeout(22)
                }
                await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
            }
            await page.waitForTimeout(650)
            await page.waitForFunction(([m,z])=>m.getZoom()>z+.05 && !m.isMoving(),[map,before.zoom],{timeout:7000})
            assert.equal(await page.evaluate(()=>visualViewport.scale),1)
            assert.equal(await page.getByRole('dialog').count(),0)
            await map.evaluate((m,camera)=>m.jumpTo(camera),before)
            await page.waitForTimeout(350)
            console.log('PASS',area,input,'on marker')
        }
        for (const gesture of ['pan','pinch']) {
            await page.waitForFunction(m=>m.loaded() && !m.isMoving(),map)
            await page.waitForTimeout(350)
            const box = await canvas.boundingBox()
            const probe = await map.evaluateHandle(m=>{
                const surface=m.getContainer().parentElement
                const center=m.getCenter(), zoom=m.getZoom()
                // A zoom may replace area labels with groups, then groups with individual pins.
                // Compare each rendered overlay against its own current geographic anchor.
                const previous=new WeakMap()
                const frames=[]
                let released=false
                const sample=()=>{
                    const frame={released,pin:[],label:[],jump:0}
                    const b=surface.getBoundingClientRect()
                    for(const node of surface.querySelectorAll('[data-lng][data-lat]')) {
                        const p=m.project([Number(node.dataset.lng),Number(node.dataset.lat)])
                        if(p.x<28||p.x>surface.clientWidth-39||p.y<52||p.y>surface.clientHeight-45) continue
                        const pin=node.matches('button[data-region], [data-atlas=group]')
                        const r=node.getBoundingClientRect()
                        const dx=r.left+r.width/2-b.left-p.x-Number(node.dataset.dx||0)
                        const dy=r.top+r.height*(node.matches('button[data-region]')?1:.5)-b.top-p.y-Number(node.dataset.dy||0)
                        const last=previous.get(node)
                        if(released && last) frame.jump=Math.max(frame.jump,Math.hypot(dx-last.dx,dy-last.dy))
                        previous.set(node,{dx,dy})
                        frame[pin?'pin':'label'].push(Math.hypot(dx,dy))
                    }
                    frames.push(frame)
                }
                const render=()=>queueMicrotask(sample)
                m.on('render',render)
                return {
                    release(){released=true},
                    finish(){
                        m.off('render',render)
                        sample()
                        const moving=frames.filter(f=>!f.released)
                        const peak=values=>+Math.max(0,...values).toFixed(2)
                        return {frames:moving.length,pins:moving.flatMap(f=>f.pin).length,
                            labels:moving.flatMap(f=>f.label).length,
                            pan:Math.round(m.project(center).dist(m.project(m.getCenter()))),zoom:+(m.getZoom()-zoom).toFixed(2),
                            pinError:peak(moving.flatMap(f=>f.pin)),labelError:peak(moving.flatMap(f=>f.label)),
                            releaseError:peak(frames.filter(f=>f.released).flatMap(f=>[...f.pin,...f.label])),
                            releaseJump:peak(frames.map(f=>f.jump)),
                            blank:moving.filter(f=>!f.pin.length&&!f.label.length).length}
                    },
                }
            })
            const x=box.x+box.width/2,y=box.y+box.height*.57
            const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
            for(let i=0;i<=12;i++){
                const pts=gesture==='pan'?[{x:x+4*i,y:y-2*i,id:1}]:
                    [{x:x-52-i*3,y,id:1},{x:x+52+i*3,y,id:2}]
                await send(i?'touchMove':'touchStart',pts)
                await page.waitForTimeout(17)
            }
            await probe.evaluate(p=>p.release())
            await send('touchEnd',[])
            await page.waitForFunction(m=>!m.isMoving(),map)
            await page.waitForTimeout(180)
            const selected=(await page.getByRole('button',{name:/^지역 선택, /}).textContent()).trim()
            if(area==='전국') assert.equal(selected,'전국')
            assert.equal(await page.getByRole('button',{name:selected,exact:true}).getAttribute('aria-pressed'),'true')
            assert.equal(await page.locator('[data-atlas=region]').count()>0,selected==='전국')
            const result={area,gesture,...await probe.evaluate(p=>p.finish())}
            console.log(JSON.stringify(result))
            results.push(result)
            await probe.dispose()
        }
    }
    assert.ok(tiles>0,'No real tiles')
    assert.deepEqual(errors,[])
    for(const r of results) {
        assert.ok(r.frames>=3 && !r.blank && (r.area==='전국'?r.labels:r.pins),JSON.stringify(r))
        assert.ok(r.gesture==='pan'?r.pan>10:r.zoom>.1,JSON.stringify(r))
        assert.ok(Math.max(r.pinError,r.labelError,r.releaseError,r.releaseJump)<2,JSON.stringify(r))
    }
} finally {
    await browser.close()
}
