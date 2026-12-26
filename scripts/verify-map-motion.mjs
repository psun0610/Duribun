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
        if (area==='서울') await page.getByRole('button',{name:'서울',exact:true}).click()
        for (const gesture of ['pan','pinch']) {
            await page.waitForFunction(m=>m.loaded() && !m.isMoving(),map)
            await page.waitForTimeout(350)
            const box = await canvas.boundingBox()
            const probe = await map.evaluateHandle(m=>{
                const surface=m.getContainer().parentElement
                const center=m.getCenter(), zoom=m.getZoom()
                const nodes=Array.from(surface.querySelectorAll(':scope > button[data-region], :scope > span[aria-hidden=true]'))
                const pos=node=>{
                    const r=node.getBoundingClientRect(), b=surface.getBoundingClientRect()
                    const origin=node.dataset.region==='true' ? .65 : node.matches('button') ? 1 : .5
                    return [r.left+r.width/2-b.left,r.top+r.height*origin-b.top]
                }
                const items=nodes.map(node=>({node,kind:node.matches('button')?'pin':'label',
                    geo:node.hasAttribute('data-lng')?[+node.dataset.lng,+node.dataset.lat]:m.unproject(pos(node))}))
                const frames=[]
                let released=false
                const sample=()=>{
                    const frame={released,pin:[],label:[],missing:[],jump:0}
                    for(const item of items) {
                        const {node,kind,geo}=item
                        const p=m.project(geo)
                        if(p.x<28||p.x>surface.clientWidth-39||p.y<52||p.y>surface.clientHeight-45) continue
                        if(!node.isConnected||!node.getClientRects().length) {
                            frame.missing.push(kind==='pin'?'pin':node.textContent)
                            continue
                        }
                        const [x,y]=pos(node)
                        const dx=x-p.x,dy=y-p.y
                        if(released && item.last) frame.jump=Math.max(frame.jump,Math.hypot(dx-item.last.dx,dy-item.last.dy))
                        item.last={dx,dy}
                        frame[kind].push(Math.hypot(dx,dy))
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
                            releaseJump:peak(frames.map(f=>f.jump)),missing:[...new Set(moving.flatMap(f=>f.missing))]}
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
            const result={area,gesture,...await probe.evaluate(p=>p.finish())}
            console.log(JSON.stringify(result))
            results.push(result)
            await probe.dispose()
        }
    }
    assert.ok(tiles>0,'No real tiles')
    assert.deepEqual(errors,[])
    for(const r of results) {
        assert.ok(r.frames>=3 && r.pins && r.labels,JSON.stringify(r))
        assert.ok(r.gesture==='pan'?r.pan>10:r.zoom>.1,JSON.stringify(r))
        assert.ok(Math.max(r.pinError,r.labelError,r.releaseError,r.releaseJump)<2 && !r.missing.length,JSON.stringify(r))
    }
} finally {
    await browser.close()
}
