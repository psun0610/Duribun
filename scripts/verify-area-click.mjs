import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import sharp from 'sharp'

const site='http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=map'
// Public boundary crossings on an east-west transect. The city lies west of each one.
const crossings=[['대구','경북',128.72435,35.836],['서울','경기',127.17862,37.57]]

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

// Only position the camera via the dev ref. Selection goes through real canvas events.
const verify=async(browser,touch)=>{
    const viewport=touch?{width:390,height:844}:{width:1265,height:712}
    const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const button=name=>page.getByRole('button',{name,exact:true})
    const press=locator=>touch?locator.tap():locator.click()
    await page.goto(site)
    const canvas=page.locator('[aria-label="확대할 수 있는 전국 지도"]')
    await canvas.locator('canvas').waitFor()
    await page.locator('[data-atlas=region]').first().waitFor()
    const map=await canvas.evaluateHandle(instance)
    const project=point=>map.evaluate((m,point)=>{
        const {x,y}=m.project(point),bounds=m.getContainer().getBoundingClientRect()
        return {x:x+bounds.x,y:y+bounds.y}
    },point)
    const select=async name=>{
        await button('지역 선택, '+name).waitFor({timeout:5000})
        await page.waitForFunction(m=>m.loaded()&&!m.isMoving(),map)
        assert.equal((await button('지역 선택, '+name).textContent()).trim(),name)
        await page.locator('h2').filter({hasText:name==='전국'?'전국 발자국':'화면 안의 장소'}).waitFor()
        const states=await map.evaluate(m=>{
            const source='duribun-areas'
            const ids=m.querySourceFeatures(source).map(f=>f.id)
            const matches=flag=>[...new Set(ids.filter(id=>m.getFeatureState({source,id})[flag]))]
            return {selected:matches('selected'),inner:matches('inner')}
        })
        assert.deepEqual(states.selected,name==='전국'?[]:[name])
        assert.deepEqual(states.inner,crossings.filter(([,outer])=>name===outer).map(([inner])=>inner))
    }
    const clickArea=async point=>{
        const {x,y}=await project(point)
        assert.ok(await map.evaluate((m,{x,y})=>document.elementFromPoint(x,y)===m.getCanvas(),{x,y}),
            'An overlay blocked the intended polygon tap')
        if(touch) await page.touchscreen.tap(x,y)
        else await page.mouse.click(x,y)
    }
    await select('전국')
    for (const [city,province,edge,lat] of crossings) {
        await press(button('지역 선택, 전국'))
        await press(page.getByRole('dialog',{name:'지역 선택'}).getByRole('button',{name:new RegExp('^'+province)}))
        await select(province)
        for (const sign of [-1,1]) {
            const from=sign===1?city:province,to=sign===1?province:city
            await canvas.scrollIntoViewIfNeeded()
            await map.evaluate((m,center)=>{m.jumpTo({center,zoom:10.65})},[edge-sign*.016,lat])
            await select(from)
            // The same border uses the theme ink only when the enclosed city is selected.
            const {x,y}=await project([edge,lat])
            const clip={x:Math.round(x)-12,y:Math.round(y)-12,width:24,height:24}
            const data=await sharp(await page.screenshot({clip})).removeAlpha().raw().toBuffer()
            const ink=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim())
            const channels=ink.slice(1).match(/../g).map(value=>parseInt(value,16))
            assert.equal(channels.length,3)
            let colored=0
            for(let i=0;i<data.length;i+=3) {
                if(channels.every((value,k)=>Math.abs(data[i+k]-value)<20)) colored++
            }
            console.log(touch?'touch':'mouse',from,'→',to,'accent pixels before selection',colored)
            assert.ok(from===city?colored>=18:colored<6)
            await clickArea([edge+sign*.016,lat])
            await select(to)
        }
        // At road scale a tap must not trigger a province jump.
        await map.evaluate((m,center)=>{m.jumpTo({center,zoom:12})},[edge+.009,lat])
        await select(province)
        await clickArea([edge-.009,lat])
        await page.waitForTimeout(250)
        await select(province)
        assert.equal(await map.evaluate(m=>m.getZoom()),12)
        for(let z=10;z>=6;z-=2) {
            await canvas.locator('canvas').press('Shift+Minus')
            await page.waitForFunction(([m,z])=>!m.isMoving() && m.getZoom()===z,[map,z])
        }
        await select('전국')
        await press(button(city+' 지역 확대'))
        await select(city)
        await press(button('전국으로 돌아가기'))
        await select('전국')
    }
    assert.deepEqual(errors,[])
    await page.close()
}

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    await verify(browser,true)
    await verify(browser,false)
} finally {
    await browser.close()
}
