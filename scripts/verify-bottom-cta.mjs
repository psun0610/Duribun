import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const engine=process.argv.includes('--webkit') ? webkit : chromium
const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
const url='http://127.0.0.1:'+(process.env.PORT||3915)+'/dev/v2-qa?screen='
try {
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    p.setDefaultTimeout(30000)
    const settle=()=>p.waitForTimeout(320)
    const sheet=p.locator('dialog[open]').last()
    const check=async(label)=>{
        await settle()
        const result=await sheet.evaluate(el=>{
            const bar=el.querySelector('[data-bottom-cta=fixed]')
            const actions=[...bar.querySelectorAll(':scope > button, :scope > a, :scope > form > button')]
            const buttons=actions.map(b=>b.getBoundingClientRect())
            const sizes=actions.map(b=>[b.getBoundingClientRect().height,getComputedStyle(b).fontSize])
            const icons=actions.flatMap(b=>[...b.querySelectorAll('svg.lucide')].map(icon=>icon.getBoundingClientRect().height))
            const box=bar.getBoundingClientRect()
            return {sizes,icons,width:el.scrollWidth-el.clientWidth,edge:Math.round(visualViewport.height+visualViewport.offsetTop-box.bottom),
                pad:box.bottom-buttons.at(-1).bottom, gap:buttons[1]?buttons[1].top-buttons[0].bottom:null,
                start:box.top,field:el.querySelector('input')?.getBoundingClientRect().bottom}
        })
        console.log(engine.name(),label,result)
        assert.ok(result.width<=1 && Math.abs(result.edge)<=1)
        assert.ok(result.sizes.length)
        for(const size of result.sizes)assert.deepEqual(size,[52,'16px'])
        if(result.gap!==null) {
            assert.equal(result.gap,8)
            assert.deepEqual(result.icons,[18,18])
        }
        return result
    }
    for(const choice of ['다녀온 곳 기록','데이트 픽 추가']){
        await p.goto(url+'add')
        await p.getByRole('button',{name:choice,exact:true}).click()
        await sheet.getByRole('button',{name:'장소 검색하기'}).waitFor()
        for(const width of [320,390,768,1440]){
            await p.setViewportSize({width,height:844})
            const normal=await check(choice+width)
            assert.equal(normal.pad,16)
        }
        await p.setViewportSize({width:390,height:844})
        await sheet.getByLabel('장소명',{exact:true}).focus()
        for(const height of [490,380,310]){
            await p.evaluate(value=>{
                Object.defineProperty(visualViewport,'height',{value,configurable:true})
                visualViewport.dispatchEvent(new Event('resize'))
            },height)
            const compact=await check('keyboard '+height)
            assert.ok(compact.field<=compact.start+1)
        }
    }
    await p.goto(url+'write')
    await sheet.locator('footer[data-bottom-cta] button').waitFor()
    await check('writer')
    await sheet.evaluate(e=>e.scrollTop=e.scrollHeight)
    await check('writer end')
} finally {await browser.close()}
