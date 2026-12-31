import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {chooseRegion} from './choose-option.mjs'

const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
try {
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    p.setDefaultTimeout(30000)
    const url='http://127.0.0.1:'+(process.env.PORT||3915)+'/dev/v2-qa?screen='
    const bar=p.locator('dialog[open] [data-bottom-cta=fixed]').last()
    const measure=async()=>{
        await p.waitForTimeout(350)
        return bar.locator('button').evaluateAll(bs=>bs.map(el=>{
            const s=getComputedStyle(el)
            const icon=el.querySelector('svg')
            return [el.matches(':disabled'),s.backgroundColor,s.color,s.opacity,s.textShadow,s.boxShadow,icon?getComputedStyle(icon).stroke:s.color]
        }))
    }
    const fg='rgb(156, 163, 175)'
    const disabled=[true,'rgb(242, 243, 245)',fg,'1','none','none',fg]
    for(const choice of ['다녀온 곳 기록','데이트 픽 추가']){
        await p.goto(url+'add')
        await p.getByRole('button',{name:choice,exact:true}).click()
        await bar.getByRole('button',{name:'장소 검색하기'}).waitFor()
        assert.deepEqual(await measure(),[disabled,disabled])
        const input=p.getByLabel('장소명',{exact:true})
        await input.fill('카페')
        await chooseRegion(p,'서울')
        const active=await measure()
        assert.deepEqual(active.map(b=>b.slice(0,2)),[[false,'rgb(255, 107, 157)'],[false,'rgb(246, 245, 247)']])
        await input.fill('')
        assert.deepEqual(await measure(),[disabled,disabled])
        console.log(engine.name(),choice,'PASS')
    }
    await p.goto(url+'write')
    await p.locator('footer[data-bottom-cta] button').waitFor()
    assert.deepEqual(await measure(),[disabled])
    console.log(engine.name(),'writer PASS')
} finally {await browser.close()}
