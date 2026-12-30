import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const safari = process.argv.includes('--webkit')
const browser = await (safari ? webkit : chromium).launch(safari ? {} : {channel:process.env.BROWSER_CHANNEL})
try {
    for (const mode of ['slow','fast','reduced']) {
        const page = await browser.newPage({viewport:{width:390,height:844},
            reducedMotion:mode==='reduced'?'reduce':'no-preference'})
        await page.route('**/*',route=>{
            const url = new URL(route.request().url())
            if (url.hostname!=='127.0.0.1') return route.abort()
            return url.pathname.startsWith('/api/') ? route.fulfill({status:204}) : route.continue()
        })
        await page.goto('http://127.0.0.1:'+(process.env.PORT||3000)+'/dev/v2-qa?screen=journal'+(mode==='slow'?'&slowDetail':''))
        await page.getByRole('button',{name:'장소별',exact:true}).first().click()
        const row=page.locator('[data-footprints=home] button[aria-label^="소담,"]').first()
        const dialog=page.locator('dialog[open]')
        await page.evaluate(()=>{
            window.positions=[]
            window.entries=[]
            const animate=Element.prototype.animate
            Element.prototype.animate=function(frames,options) {
                if(this.matches('dialog[data-page-path]')) window.entries.push(options.duration)
                return animate.call(this,frames,options)
            }
            function sample() {
                const el=document.querySelector('dialog[open]')
                if (el) window.positions.push(Math.round(el.getBoundingClientRect().x))
                requestAnimationFrame(sample)
            }
            sample()
        })
        for (let visit=0;visit<(mode==='fast'?2:1);visit++) {
            await page.evaluate(()=>{window.positions=[];window.entries=[]})
            await row.click()
            let preview
            if (mode==='slow') {
                await dialog.locator('[data-skeleton=recordBody]').waitFor()
                assert.match(await dialog.innerText(),/소담[\s\S]*12:30/)
                preview=await dialog.locator('img').first().boundingBox()
            }
            await dialog.getByRole('button',{name:'장소 관리'}).waitFor()
            await page.waitForTimeout(300)
            if (preview) {
                const final=await dialog.locator('img').first().boundingBox()
                assert.equal(final.y,preview.y)
                assert.equal(final.height,preview.height)
            }
            const xs=await page.evaluate(()=>window.positions)
            assert.equal(xs.at(-1),0)
            assert.ok(xs.every((x,i)=>!i || x<=xs[i-1]+1),xs.join(','))
            const entries=await page.evaluate(()=>window.entries)
            console.log(xs.slice(0,10),entries)
            assert.equal(entries.length,mode==='reduced'?0:1)
            if (mode==='reduced') assert.ok(xs.every(x=>x===0))
            console.log(mode,visit,'passed')
            if (mode==='fast' && !visit) {
                await dialog.getByRole('button',{name:'뒤로',exact:true}).click()
                await dialog.waitFor({state:'hidden'})
            }
        }
        await page.close()
    }
} finally {
    await browser.close()
}
