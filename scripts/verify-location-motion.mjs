import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { chooseRegion } from './choose-option.mjs'

// WebKit uses pointer drags and the map keyboard. Only Chromium exposes CDP multi-touch.
const useWebKit=process.argv.includes('--webkit')
const browser=useWebKit?await webkit.launch():await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
const point=[128.5955,35.8681]
const address='대구 중구 동성로 12'

// The QA route already holds a MapLibre ref. Read that instance without modifying app code.
const mapRef=node=>{
    const key=Object.keys(node).find(k=>k.startsWith('__reactFiber'))
    for(let owner=node[key];owner;owner=owner.return) {
        for(let hook=owner.memoizedState;hook;hook=hook.next) {
            const ref=hook.memoizedState?.current
            if(ref?.getContainer?.()===node && ref.project) return ref
        }
    }
    throw Error('Missing local map ref')
}

const trace=(map,point)=>{
    const surface=map.getContainer().parentElement
    const center=map.getCenter(),zoom=map.getZoom()
    const last=new Map()
    const result={frames:0,pins:0,labels:0,blank:0,pinError:0,labelError:0,releaseJump:0}
    let released=false
    const sample=()=>{
        const bounds=surface.getBoundingClientRect()
        let pin=false,labels=0
        for(const node of surface.querySelectorAll(':scope > [data-lng][data-lat]')) {
            const lng=+node.dataset.lng,lat=+node.dataset.lat
            const place=lng===point[0] && lat===point[1]
            const p=map.project([lng,lat])
            if(!place && (p.x<0 || p.x>bounds.width || p.y<0 || p.y>bounds.height)) continue
            const b=node.getBoundingClientRect()
            const dx=b.left+b.width/2-bounds.left-p.x
            const dy=b.top+b.height*(place?1:.5)-bounds.top-p.y
            const key=place?'pinError':'labelError'
            result[key]=Math.max(result[key],Math.hypot(dx,dy))
            const prev=last.get(node)
            if(released && prev) result.releaseJump=Math.max(result.releaseJump,Math.hypot(dx-prev.dx,dy-prev.dy))
            last.set(node,{dx,dy})
            if(place) pin=true
            else if(node.textContent.trim()) labels++
        }
        if(!released) {
            result.frames++
            result.pins+=Number(pin)
            result.labels+=labels
            if(!labels) result.blank++
        }
    }
    const render=()=>queueMicrotask(sample)
    map.on('render',render)
    return {
        release(){released=true},
        stop(){
            map.off('render',render)
            sample()
            return {...result,pan:map.project(center).dist(map.project(map.getCenter())),zoom:map.getZoom()-zoom}
        },
    }
}

try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    // Exercise real MapLibre rendering on a deterministic local street grid when the upstream is offline.
    if(process.argv.includes('--offline')){
        const {fromGeojsonVt}=createRequire(createRequire(import.meta.url).resolve('maplibre-gl'))('@maplibre/vt-pbf')
        await page.route('**/api/tiles/**',async route=>{
            const [tx,ty]=route.request().url().split('/').slice(-2).map(Number)
            const place={features:[]},transportation={features:[]}
            for(let i=0;i<10;i++){
                const y=i*410+205
                transportation.features.push({type:2,tags:{class:'primary'},geometry:[[[0,y],[4096,y]]]})
                for(let j=0;j<10;j++){
                    place.features.push({type:1,tags:{name:'테스트'+(tx%10)+j+(ty%10)+i},geometry:[[j*410+205,y]]})
                }
            }
            await route.fulfill({contentType:'application/x-protobuf',body:Buffer.from(fromGeojsonVt({place,transportation}))})
        })
    }
    const session=useWebKit?null:await page.context().newCDPSession(page)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const button=name=>page.getByRole('button',{name,exact:true})
    const dialog=page.locator('dialog[open]')
    const canvas=dialog.locator('[aria-label$="위치 지도"]')
    const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
    const inspect=async screen=>{
        await canvas.locator('canvas').waitFor()
        assert.equal(await dialog.getByRole('button',{name:/^지도 (확대|축소)$/}).count(),0)
        await canvas.scrollIntoViewIfNeeded()
        const map=await canvas.evaluateHandle(mapRef)
        const settled=async()=>{
            await page.waitForFunction(m=>!m.isMoving() && m.loaded(),map)
            await page.waitForFunction(m=>m.getContainer().parentElement.querySelectorAll(':scope > [data-lng][data-lat]').length>=2,map)
        }
        const location=async()=>{
            await settled()
            assert.equal(await canvas.getAttribute('aria-label'),address+' 위치 지도')
            assert.ok(await dialog.getByText(address,{exact:true}).isVisible())
            return map.evaluate((m,point)=>{
                const parent=m.getContainer().parentElement
                const marker=Array.from(parent.querySelectorAll('[data-lng][data-lat]')).find(node=>
                    +node.dataset.lng===point[0] && +node.dataset.lat===point[1])
                if(!marker) throw Error('Selected place coordinates changed')
                return {distance:m.project(point).dist(m.project(m.getCenter())),zoom:m.getZoom(),
                    roads:m.querySourceFeatures('land',{sourceLayer:'transportation'}).length}
            },point)
        }
        const initial=await location()
        console.log(screen,initial)
        assert.ok(initial.distance<1 && initial.zoom===14 && initial.roads>0)
        for(const gesture of ['pan','zoomIn','zoomOut','return','pan']) {
            const b=await canvas.boundingBox()
            const x=b.x+b.width/2,y=b.y+b.height*.54
            const probe=await map.evaluateHandle(trace,point)
            if(gesture==='return') await button('장소로 돌아가기').tap()
            else if(useWebKit){
                if(gesture==='pan'){
                    await page.mouse.move(x,y)
                    await page.mouse.down()
                    await page.mouse.move(x+36,y-12,{steps:12})
                    await page.waitForTimeout(180)
                    await probe.evaluate(p=>p.release())
                    await page.mouse.up()
                } else {
                    await canvas.locator('canvas').press(gesture==='zoomIn'?'Equal':'Minus')
                }
                await page.waitForTimeout(400)
            } else {
                for(let i=0;i<=12;i++){
                    const gap=gesture==='zoomIn'?54+i*3:90-i*3
                    const pts=gesture==='pan'?[{x:x+i*3,y:y-i,id:1}]:[{x:x-gap,y,id:1},{x:x+gap,y,id:2}]
                    await send(i?'touchMove':'touchStart',pts)
                    await page.waitForTimeout(17)
                }
                await probe.evaluate(p=>p.release())
                await send('touchEnd',[])
            }
            const current=await location()
            const r=await probe.evaluate(p=>p.stop())
            await probe.dispose()
            console.log(screen,gesture,JSON.stringify(r,(_,v)=>typeof v==='number'?+v.toFixed(3):v))
            assert.ok(r.frames>=3 && r.pins===r.frames && r.labels && !r.blank)
            assert.ok(Math.max(r.pinError,r.labelError,r.releaseJump)<2)
            if(gesture==='pan') assert.ok(r.pan>10 && current.distance>10)
            if(gesture==='zoomIn') assert.ok(r.zoom>.15)
            if(gesture==='zoomOut') assert.ok(r.zoom<-.15)
            if(gesture==='return') assert.ok(current.distance<1 && Math.abs(current.zoom-initial.zoom)<.01)
        }
        await map.dispose()
    }
    await page.goto('http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=add')
    await button('다녀온 곳 기록').tap()
    await chooseRegion(page,'대구')
    await page.getByRole('textbox',{name:'장소명',exact:true}).fill('골목 식당')
    await button('주소 검색하기').tap()
    await page.getByRole('region',{name:'장소 검색 결과'}).getByText('골목 식당',{exact:true}).tap()
    await button('지도 보기').tap()
    await inspect('등록')
    // Save with the camera deliberately off-center. Detail must reopen on the original restaurant.
    await button('기록 저장').tap()
    await page.getByRole('dialog',{name:'방문 기록을 남겼어요'}).waitFor()
    await button('닫기').tap()
    await dialog.waitFor({state:'hidden'})
    await button('장소별').tap()
    await page.getByRole('button',{name:/^골목 식당, /}).first().tap()
    await page.getByRole('dialog',{name:'장소 상세'}).getByRole('button',{name:'지도',exact:true}).tap()
    await inspect('상세')
    assert.deepEqual(errors,[])
} finally {
    await browser.close()
}
