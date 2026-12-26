import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import sharp from 'sharp'

// Verify the displayed palette independently of the application's theme definition.
const THEMES={
    pink:{name:'핑크',accent:'#ff6b9d',steps:['#ffdee7','#ffbdd1','#ff95b6','#ff6b9d']},
    green:{name:'초록',accent:'#178660',steps:['#cfefe2','#8fd6bb','#4fb08e','#178660']},
    sky:{name:'하늘',accent:'#157db3',steps:['#cfeaf9','#93d4f3','#57add9','#157db3']},
    black:{name:'검정',accent:'#25282c',steps:['#dcdee2','#afb4bb','#6a717a','#25282c']},
}

const site='http://127.0.0.1:'+(process.env.PORT || 3236)+'/dev/v2-qa?screen=map'
const output=process.env.OUTPUT || '../qa-c48-app'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})

const mapRef=node=>{
    const key=Object.keys(node).find(k=>k.startsWith('__reactFiber'))
    for(let owner=node[key];owner;owner=owner.return){
        for(let hook=owner.memoizedState;hook;hook=hook.next){
            const ref=hook.memoizedState?.current
            if(ref?.getContainer?.()===node && ref.project) return ref
        }
    }
    throw Error('Local MapLibre ref missing')
}
const rgb=color=>'rgb('+color.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ')+')'
const ink={pink:'#96234f',green:'#11553f',sky:'#105579',black:'#25282c'}

async function verify(width,blocked=false){
    const mobile=width===390
    const page=await browser.newPage({viewport:{width,height:mobile?844:960},isMobile:mobile,hasTouch:mobile})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/hydrat|did not match|server rendered html/i.test(m.text()))errors.push(m.text())})
    page.on('request',r=>{if(r.method()==='POST' && !r.url().includes('/__next'))errors.push('Unexpected POST '+new URL(r.url()).pathname)})
    if(blocked) await page.addInitScript(()=>{
        for(const method of ['getItem','setItem']){
            const original=Storage.prototype[method]
            Storage.prototype[method]=function(key,...args){
                if(key==='duribun.theme') throw new DOMException('storage disabled','SecurityError')
                return original.call(this,key,...args)
            }
        }
    })
    await page.goto(site)
    const button=name=>page.getByRole('button',{name,exact:true})
    const sheet=page.getByRole('dialog',{name:'강조 색상'})
    const input=value=>sheet.locator('input[type=radio][value="'+value+'"]')
    const capture=async (theme,screen)=>{
        if(!mobile || blocked) return
        await page.evaluate(()=>document.fonts.ready)
        await page.waitForTimeout(400)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await page.screenshot({path:join(output,theme+'-'+screen+'.png'),animations:'disabled'})
    }
    const applied=async theme=>{
        await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)
        const color=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--primary').trim())
        assert.equal(color.toLowerCase(),THEMES[theme].accent.toLowerCase())
    }
    const done=async()=>{
        await sheet.getByRole('button',{name:'완료',exact:true}).click()
        await sheet.waitFor({state:'hidden'})
    }
    const canvas=page.locator('[aria-label="확대할 수 있는 전국 지도"]')
    await canvas.locator('canvas').waitFor()
    const map=await canvas.evaluateHandle(mapRef)
    const position=()=>map.evaluate(m=>[m.getZoom(),...m.getCenter().toArray()])
    const daegu=async theme=>{
        await button('대구').click()
        await page.waitForFunction(m=>m.loaded() && !m.isMoving() &&
            m.getFeatureState({source:'duribun-areas',id:'대구'}).selected,map)
        await canvas.scrollIntoViewIfNeeded()
        await capture(theme,'daegu')
        const colors=await map.evaluate(m=>['area-selected','area-detail','area-rim','area-inner-rule']
            .map(layer=>m.getPaintProperty(layer,'line-color')))
        assert.deepEqual(colors,[ink[theme],ink[theme],'#ffffff','#617f79'])
        // Sample the public Daegu–Gyeongbuk border itself, avoiding badges and controls.
        const clip=await map.evaluate(m=>{
            const b=m.getContainer().getBoundingClientRect()
            const p=m.project([128.627779,36.068193])
            return {x:Math.round(p.x+b.x)-15,y:Math.round(p.y+b.y)-15,width:30,height:30}
        })
        const data=await sharp(await page.screenshot({clip})).removeAlpha().raw().toBuffer()
        const channels=ink[theme].slice(1).match(/../g).map(v=>parseInt(v,16))
        let pixels=0
        for(let i=0;i<data.length;i+=3) if(channels.every((v,j)=>Math.abs(data[i+j]-v)<20)) pixels++
        console.log(theme,'border pixels',pixels)
        assert.ok(pixels>=16)
        await button('전국으로 돌아가기').click()
        await page.locator('[data-atlas=region]').first().waitFor()
        await ready(theme)
    }
    const ready=async theme=>{
        const {steps}=THEMES[theme]
        await page.waitForFunction(({m,steps})=>m.loaded() && !m.isMoving() &&
            m.getSource('duribun-areas') && m.getFeatureState({source:'duribun-areas',id:'서울'}).shade===steps[3] &&
            m.getFeatureState({source:'duribun-areas',id:'경북'}).shade===steps[1], {m:map,steps})
        const legend=page.locator('[aria-label="방문 장소 수"] i')
        await legend.first().waitFor()
        assert.deepEqual(await legend.evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundColor)),steps.map(rgb))
    }
    await ready('pink')
    const baseline=await position()
    const identity=()=>page.locator('article').filter({has:button('내 프로필 수정')}).innerText()
    let original
    for(const theme of blocked?['green']:['pink','green','sky','black']){
        console.log('Checking',width,theme,blocked?'storage blocked':'')
        await button('마이').click()
        await button('테마').waitFor()
        original??=await identity()
        await button('테마').click()
        await sheet.waitFor()
        assert.equal(await sheet.locator('input[type=radio]').count(),4)
        const radio=input(theme)
        assert.equal(await sheet.getByRole('radio',{name:new RegExp(THEMES[theme].name)}).count(),1)
        if(!await radio.isChecked()){
            await sheet.locator('input:checked').focus()
            await page.keyboard.press('ArrowRight')
            assert.ok(await radio.isChecked())
        }
        await applied(theme)
        if(blocked) await sheet.getByRole('status').waitFor()
        await done()
        if(!blocked && theme!=='pink') assert.equal(await page.evaluate(()=>localStorage.getItem('duribun.theme')),theme)
        assert.equal(await identity(),original)
        await page.getByText('지우님과 연결돼 있어요.',{exact:true}).waitFor()
        await page.evaluate(()=>window.scrollTo(0,0))
        await capture(theme,'me')
        await button('테마').click()
        await sheet.waitFor()
        assert.ok(await radio.isChecked())
        await capture(theme,'sheet')
        await page.keyboard.press('Escape')
        await sheet.waitFor({state:'hidden'})
        await button('지도').click()
        await ready(theme)
        assert.deepEqual(await position(),baseline)
        await capture(theme,'map')
        if (!blocked && mobile) await daegu(theme)
    }
    await page.reload()
    await button('마이').waitFor()
    await applied(blocked?'pink':'black')
    assert.deepEqual(errors,[])
    await page.close()
}
try{
    await verify(390)
    await verify(1440)
    await verify(390,true)
    console.log('PASS theme keyboard, account, map, legend, persistence, storage denial and hydration')
} finally {
    await browser.close()
}
