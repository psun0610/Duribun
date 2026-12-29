import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.PORT||3914)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const cards=p.locator('[data-footprints=home] [class*="dateCard"]')
const pause=()=>p.waitForTimeout(550)
const top=p.locator('dialog[open]').last()
await p.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
    return route.continue()
})
try{
    await p.goto(base+'/dev/v2-qa?screen=journal',{timeout:90000,waitUntil:'domcontentloaded'})
    await cards.first().waitFor({timeout:50000})
    await p.evaluate(()=>document.fonts.ready)
    for(const width of [390,320,768]){
        await p.setViewportSize({width,height:844})
        const sizes=[]
        for(const i of [0,1]){
            await cards.nth(i).click()
            const preview=top.locator('[class*="preview"]').first()
            await preview.waitFor({timeout:5000})
            await pause()
            const {width:w,height:h}=await preview.boundingBox()
            sizes.push([w,h])
            assert.ok(Math.abs(w/1.93-h)<1)
            assert.equal(await top.locator('[data-scene]').count(),i)
            assert.equal(await top.getByLabel('하루 사진 크게 보기').count(),1-i)
            assert.ok(await top.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
            if(process.env.VISIT_SHOTS && width===390)await p.screenshot({path:process.env.VISIT_SHOTS+'/day-detail-'+(i?'art':'photos')+'.png'})
            if(!i){
                await top.getByLabel('하루 사진 2',{exact:true}).click({timeout:3000})
                assert.match(await preview.innerText(),/2 \/ /)
                await preview.click()
                await pause()
                await p.goBack()
                await pause()
                await preview.waitFor({timeout:3000})
            }
            await p.goBack()
            await top.waitFor({state:'hidden',timeout:5000})
        }
        console.log(width,sizes)
        assert.deepEqual(sizes[0],sizes[1])
    }
}finally{await browser.close()}
