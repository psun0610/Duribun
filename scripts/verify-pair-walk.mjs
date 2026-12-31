import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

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
        let tiles=0
        page.on('request',r=>{if(r.url().includes('/api/tiles/'))tiles++})
        await page.goto(root)
        await page.locator('[data-home-pets]').waitFor()
        assert.equal(await page.locator('[data-home-pets]>svg').count(),2)
        assert.equal(await page.locator('canvas.maplibregl-canvas').count(),0)
        assert.equal(await page.getByRole('button',{name:'쿠키 주기'}).count(),0)
        assert.equal(tiles,0)
        await page.getByRole('button',{name:'지도',exact:true}).click()
        const me=page.locator('button[data-walker=self]')
        const peer=page.locator('button[data-walker=partner]')
        const note=page.locator('[role=status][data-side]')
        const host=page.locator('[aria-label="확대할 수 있는 전국 지도"]')
        const canvas=host.locator('canvas').first()
        await canvas.waitFor()
        await page.locator('[data-atlas=region]').first().waitFor()
        const map=await host.evaluateHandle(instance)
        assert.equal(await me.count(),0)
        await map.evaluate(m=>m.jumpTo({center:[126.914,37.5516],zoom:9}) && true)
        await page.waitForTimeout(600)
        assert.equal(await me.count(),0)
        await map.evaluate(m=>m.jumpTo({center:[126.914,37.5516],zoom:13.25}) && true)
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
        const start=await canvas.evaluate(node=>{
            const r=node.getBoundingClientRect()
            for(let y=r.top+90;y<r.bottom-80;y+=20)for(let x=r.left+48;x<r.right-64;x+=20)
                if(document.elementFromPoint(x,y)===node)return {x,y}
            throw Error('No unobstructed canvas')
        })
        const pin=page.locator('button[data-lng][data-selected]').first()
        const origin=(await pin.boundingBox()).x
        await page.mouse.move(start.x,start.y)
        await page.mouse.down()
        const offsets=()=>page.evaluate(()=>{
            const pin=document.querySelector('button[data-lng][data-selected]').getBoundingClientRect()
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
        await map.evaluate(m=>m.jumpTo({zoom:8}) && true)
        await me.waitFor({state:'detached'})
        assert.equal(await peer.count(),0)
        assert.deepEqual(errors,[])
        console.log('PASS gestures, keyboard, zoom, shift and drift',width,shift,max)
        await page.close()
    }
} finally {await browser.close()}
