import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'msedge'})
try {
    for (const width of [320,390,768]) {
        const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
        await page.goto('http://127.0.0.1:'+(process.env.PORT||3915)+'/dev/v2-qa?screen=write',{waitUntil:'load'})
        const dialog=page.locator('dialog[open]').last()
        const stars=dialog.getByRole('slider',{name:'만족도',exact:true})
        await stars.waitFor()
        await page.waitForFunction(()=>document.querySelector('dialog[open] [role=slider]')?.matches(':enabled, [tabindex="0"]'))
        const toggle=dialog.getByRole('button',{name:/^상세 평가/})
        const check=async()=>{
            const rows=await dialog.locator(':scope > div').first().evaluate(e=>[...e.children]
                .filter(n=>n.getBoundingClientRect().height && n.tagName!=='FOOTER')
                .map((n,i,a)=>[i?Math.round(n.getBoundingClientRect().top-a[i-1].getBoundingClientRect().bottom):0,
                    getComputedStyle(n).borderTopWidth,getComputedStyle(n).borderBottomWidth]))
            assert(rows.length>=7)
            for(const row of rows.slice(1)) assert.deepEqual(row,[24,'0px','0px'])
            assert(await dialog.getByText('사진과 공개 설정',{exact:false}).first().isVisible())
            assert(await dialog.getByText('사진 추가',{exact:true}).first().isVisible())
            assert.equal(await stars.count(),1)
        }
        await check()
        await stars.press('End')
        await toggle.tap()
        await dialog.locator('#metrics').waitFor()
        await dialog.getByRole('heading',{name:'한 줄 후기',exact:true}).waitFor()
        await dialog.getByRole('textbox',{name:'한 줄 후기',exact:true}).waitFor()
        await check()
        for(const slider of await dialog.locator('#metrics [role=slider]').all()) await slider.press('Home')
        assert.match(await toggle.innerText(),/평균 1\.4/)
        await toggle.tap()
        assert.equal(await stars.getAttribute('aria-valuenow'),'5')
        await check()
        console.log('writer layout OK',width)
        await page.close()
    }
} finally {await browser.close()}
