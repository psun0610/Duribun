import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try {
    const page=await browser.newPage({viewport:{width:360,height:844},reducedMotion:'reduce'})
    await page.route('**/api/tiles/**',r=>r.fulfill({status:204}))
    await page.goto('http://127.0.0.1:'+(process.env.PORT||3276)+'/dev/v2-qa?screen=xp200-cat')
    const nav=page.getByRole('navigation',{name:'주 메뉴'})
    await nav.waitFor()
    await page.evaluate(()=>document.fonts.ready)
    for(const width of [320,360,375,380,381,390,430,719,720,768,870,871,1024,1440,1920]){
        await page.setViewportSize({width,height:width<720?844:960})
        const buttons=await nav.locator('button').evaluateAll(items=>items.map(button=>{
            const style=getComputedStyle(button)
            const bounds=button.getBoundingClientRect()
            const icon=button.querySelector('svg').getBoundingClientRect()
            const text=document.createRange()
            text.selectNodeContents(button.lastChild)
            const label=text.getBoundingClientRect()
            const inside=r=>r.left>=bounds.left-1 && r.right<=bounds.right+1 &&
                r.top>=bounds.top-1 && r.bottom<=bounds.bottom+1
            const font=parseFloat(style.fontSize)
            return {name:button.textContent, icon:icon.width/font, gap:parseFloat(style.gap)/font,
                width:bounds.width,height:bounds.height,fit:inside(label)&&inside(icon)&&bounds.left>=0&&bounds.right<=innerWidth}
        }))
        assert.equal(buttons.length,5)
        for(const button of buttons){
            const description=width+' '+button.name
            assert.ok(button.fit && button.width>=44 && button.height>=44,description)
            assert.ok(Math.abs(button.icon-1.625)<.003 && Math.abs(button.gap-.25)<.001,description)
        }
        if(width<871) assert.equal(buttons[4].width,buttons[4].height)
    }
    console.log('PASS nav labels, icon and gap ratios, touch targets and mobile add button at 15 widths')
} finally {
    await browser.close()
}
