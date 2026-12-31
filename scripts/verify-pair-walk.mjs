import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const safari=process.argv.includes('--webkit')
const browser=safari?await webkit.launch():await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const root='http://127.0.0.1:'+(process.env.PORT||3385)+'/dev/v2-qa?screen=care'
try {
    for (const width of [390,360,1440]) {
        const mobile=width<720, reduced=width===360
        const page=await browser.newPage({viewport:{width,height:844},hasTouch:mobile,isMobile:mobile,
            reducedMotion:reduced?'reduce':'no-preference'})
        page.setDefaultTimeout(22000)
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        if (process.argv.includes('--offline')) await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
        await page.goto(root)
        const me=page.locator('button[data-walker=self]')
        const peer=page.locator('button[data-walker=partner]')
        const note=page.locator('[role=status][data-side]')
        const canvas=page.locator('[aria-label="우리 동네 지도"] canvas').first()
        await peer.waitFor()
        await page.locator('[data-skeleton=map]').waitFor({state:'hidden'})
        if (width===390) {
            await page.locator('button[data-facing=left]').waitFor({timeout:32000})
            assert.equal(await peer.getAttribute('data-facing'),'right')
            await note.waitFor()
            assert.equal(await note.textContent(),'발맞춰 볼까?')
            assert.equal(await note.getAttribute('aria-live'),'off')
            await page.waitForFunction(()=>document.querySelector('[role=status][data-side]')?.textContent==='하나, 둘!')
            await peer.tap()
            assert.equal(await page.locator('button[data-facing]').count(),0)
            console.log('PASS two speakers and interrupt')
        }
        for (const [speaker,name] of [[me,'모찌'],[peer,'두리']]) {
            assert.equal(await speaker.getAttribute('aria-label'),name+' 쓰다듬기')
            if (mobile) await speaker.tap()
            else await speaker.click()
            assert.equal(await speaker.getAttribute('data-reaction'),'tap')
            await note.waitFor()
            assert.equal(await note.textContent(),speaker===peer && width===390?'같이 걷자!':'안녕!')
            assert.equal(await note.getAttribute('aria-live'),'polite')
            await page.waitForFunction(el=>!el.dataset.reaction,await speaker.elementHandle())
            await speaker.press('ArrowRight')
            assert.equal(await speaker.getAttribute('data-reaction'),'pet')
            assert.equal(await note.textContent(),'기분 좋아!')
            await page.waitForFunction(el=>!el.dataset.reaction,await speaker.elementHandle())
        }
        const frame=await canvas.boundingBox()
        const start={x:frame.x+frame.width*.42,y:frame.y+40}
        const pin=page.locator('button[data-lng][data-selected=true]').first()
        const origin=(await pin.boundingBox()).x
        await page.mouse.move(start.x,start.y)
        await page.mouse.down()
        const offsets=()=>page.evaluate(()=>{
            const pin=document.querySelector('button[data-lng][data-selected=true]').getBoundingClientRect()
            return Array.from(document.querySelectorAll('button[data-walker]'),el=>el.getBoundingClientRect().x-pin.x)
        })
        const before=await offsets()
        let max=0
        for (let i=1;i<=10;i++) {
            await page.mouse.move(start.x+4*i,start.y)
            await page.waitForTimeout(25)
            const sample=await offsets()
            assert.equal(sample.length,2)
            max=Math.max(max,...sample.map((v,j)=>Math.abs(v-before[j])))
        }
        const shift=(await pin.boundingBox()).x-origin
        await page.mouse.up()
        assert.ok(shift>22,'expected a real camera drag, received '+shift)
        assert.ok(max<=2,'walker drift '+max)
        await page.waitForTimeout(850)
        await page.getByRole('button',{name:'쿠키 주기',exact:true}).click()
        await page.locator('button[data-walker=self][data-eating]').waitFor()
        assert.equal(await peer.getAttribute('aria-disabled'),'true')
        await page.locator('button[data-walker=self][data-eating]').waitFor({state:'hidden'})
        assert.deepEqual(errors,[])
        console.log('PASS gestures, keyboard, snack, shift and drift',width,shift,max)
        await page.close()
    }
} finally {await browser.close()}
