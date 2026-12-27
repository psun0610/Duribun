// Run against the local development fixture only. No real account or rewards are used.
import assert from 'node:assert/strict'
import path from 'node:path'
import { chromium, webkit } from 'playwright'

const isWebKit=process.argv.includes('--webkit')
const browser=await (isWebKit?webkit:chromium).launch(isWebKit?{}:{channel:process.env.BROWSER_CHANNEL || 'msedge'})
const url='http://127.0.0.1:'+Number(process.env.PORT || 3236)+'/dev/v2-qa?screen=care&room=1'
const errors=[]
const make=async(width=390,height=844,reduce=false)=>{
    const page=await browser.newPage({isMobile:width<768,hasTouch:true,viewport:{width,height},locale:'ko-KR',
        reducedMotion:reduce?'reduce':'no-preference'})
    page.setDefaultTimeout(10000)
    page.setDefaultNavigationTimeout(60000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    return page
}
const btn=(page,name)=>page.getByRole('button',{name,exact:typeof name==='string'})
const shot=async(page,title)=>{
    if (!process.env.CARE_SHOTS) return
    if (['log','activity','night'].includes(title)) await page.waitForTimeout(560)
    await page.screenshot({path:path.join(process.env.CARE_SHOTS,(isWebKit?'wk':'edge')+'-'+title+'.png')})
}
const center=async loc=>{
    const box=await loc.boundingBox()
    assert.ok(box,'no bounds for '+loc)
    return [box.x+box.width/2,box.y+box.height/2]
}
const tap=async(page,loc)=>page.touchscreen.tap(...await center(loc))
const enter=async(page,query='')=>{
    await page.goto(url+query,{waitUntil:'domcontentloaded'})
    await btn(page,'공놀이').waitFor({timeout:90000})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
    assert.equal(await page.getByRole('heading',{level:1}).textContent(),'모찌')
}
const checkRoom=async()=>{
    const page=await make()
    await enter(page)
    await shot(page,'room')
    const pet=btn(page,/모찌 쓰다듬기/)
    const food=btn(page,'쿠키 무료로 주기')
    const dialog=page.getByRole('dialog')
    const close=async()=>{
        await btn(page,'닫기').click()
        await dialog.waitFor({state:'hidden'})
    }
    const hold=async loc=>{
        await page.mouse.move(...await center(loc))
        await page.mouse.down()
    }
    await page.touchscreen.tap(78,484)
    await page.waitForFunction(()=>document.querySelector('[data-walk=true]'))
    await page.touchscreen.tap(320,475)
    await page.waitForFunction(()=>document.querySelector('button[data-walk=false]')?.offsetLeft>240)
    await hold(pet)
    await page.locator('[data-rx=heart]').waitFor()
    await page.waitForTimeout(1450)
    assert.ok(await page.locator('[data-rx=heart]').isVisible())
    await page.mouse.up()
    await page.locator('[data-rx=heart]').waitFor({state:'hidden'})
    await btn(page,'불 끄고 재우기').click()
    await btn(page,'불 켜고 깨우기').waitFor()
    await shot(page,'night')
    await btn(page,'불 켜고 깨우기').click()
    await btn(page,'불 끄고 재우기').waitFor()
    await hold(food)
    await page.mouse.move(300,125,{steps:5})
    await page.mouse.up()
    assert.ok(await food.isVisible(),'miss consumed cookie')
    await hold(food)
    await page.mouse.move(...await center(pet),{steps:5})
    await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.ok(await food.isVisible(),'cancel consumed cookie')
    await hold(food)
    await page.mouse.move(...await center(pet),{steps:5})
    assert.equal(await pet.getAttribute('data-hungry'),'true')
    await page.mouse.up()
    await page.locator('[data-eating=true]').waitFor()
    await food.waitFor({state:'hidden'})
    await page.locator('[data-eating=true]').waitFor({state:'hidden'})
    await btn(page,'돌봄 기록').click()
    const log=await dialog.innerText()
    assert.match(log,/쿠키 주기/)
    assert.match(log,/쓰다듬기/)
    assert.match(log,/우유는 .+ 차례/)
    assert.equal(await dialog.locator('li').count(),7)
    assert.equal(await btn(page,/광고/).count(),0)
    await shot(page,'log')
    await close()
    await btn(page,/경험치 모으기/).click()
    assert.equal(await dialog.locator('li').count(),6)
    assert.equal(await dialog.locator('progress,[role=progressbar]').count(),0)
    assert.doesNotMatch(await dialog.innerText(),/XP|경험치 [0-9]|최근 기록/)
    await shot(page,'activity')
    await close()
    await enter(page,'&milk=1')
    await tap(page,btn(page,'우유 무료로 주기'))
    await page.locator('[data-eating=true]').waitFor()
    await btn(page,'돌봄 기록').click()
    assert.match(await dialog.innerText(),/우유 주기/)
    await page.close()
    console.log('Walk and retarget, hold, sleep and wake, miss/cancel/feed, milk, history, activities PASS')
}
const motionState=page=>page.evaluate(()=>{
    const pet=document.querySelector('[data-rally]')
    if (!pet) return {}
    const side=pet.querySelector('[data-view=side]')
    const mat=side.getScreenCTM()
    const ball=document.querySelector('[aria-label="공놀이 멈추기"] svg').getBoundingClientRect()
    return {phase:pet.dataset.rally,feet:[...side.querySelectorAll('[data-paw]')].map(v=>v.getAttribute('transform')),
        floor:mat.d*145+mat.b*80+mat.f,ball:ball.y+ball.height*.965,combo:document.querySelector('[data-combo]').dataset.combo}
})
const checkMotion=async species=>{
    const page=await make()
    await enter(page,'&species='+species)
    const clock=page.clock
    await clock.install()
    await clock.pauseAt(new Date(Date.now()+500))
    const tick=dt=>clock.runFor(dt)
    const toy=btn(page,'공놀이')
    const target=page.locator('[data-landing]')
    await tap(page,toy)
    await tick(270)
    assert.equal(await page.locator('svg[data-walker='+species+']').count(),1)
    const ready=await motionState(page)
    await tap(page,target)
    await tick(110)
    const step=await motionState(page)
    assert.equal(step.phase,'walk')
    await tick(90)
    assert.equal(step.feet.length,species==='mochi'?0:4)
    if (step.feet.length) assert.notDeepEqual(step.feet,(await motionState(page)).feet)
    // Force a short rebound at the right wall in this disposable fixture.
    if (species==='cat') await page.evaluate(()=>{Math.random=()=>.57})
    await tick(1140)
    let before,impact
    for(let i=0;i<18;i++) {
        await tick(16)
        const current=await motionState(page)
        if (current.phase==='hit') {impact=current;break}
        before=current
    }
    assert.ok(impact,'first contact missed for '+species)
    assert.ok(ready.floor-impact.floor>12)
    assert.equal(before.phase,'air')
    assert.equal(before.combo,'0')
    await shot(page,'impact-'+species)
    await tick(94)
    const rebound=await motionState(page)
    assert.equal(rebound.combo,'1')
    assert.ok(before.ball<impact.ball && rebound.ball<impact.ball)
    await tick(310)
    assert.ok(Math.abs((await motionState(page)).floor-ready.floor)<2)
    if (species==='cat') {
        for(let n=2;n<=5;n++) {
            if (n===3) assert.ok(await target.evaluate(el=>{
                const r=el.getBoundingClientRect()
                return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-rally]')
            }),'landing circle overlaps the pet hit area')
            await tap(page,target)
            for(let i=0;i<18 && Number((await motionState(page)).combo)<n;i++) await tick(100)
            assert.equal((await motionState(page)).combo,String(n))
        }
        await tick(170)
        assert.match(await page.locator('[data-combo]').innerText(),/오늘 완료/)
        assert.equal(await page.locator('dialog[open]').count(),0)
        await shot(page,'combo')
        await tick(3200)
        assert.ok(await toy.isVisible(),'automatic return after missed rebound')
    } else {
        await page.keyboard.press('Escape')
        await tick(100)
        assert.ok(await toy.isVisible())
    }
    await page.close()
    console.log(species,'step, contact, rebound, landing and exit PASS')
}
const checkControls=async(width,height,reduce)=>{
    const page=await make(width,height,reduce)
    await enter(page)
    const stage=page.locator('[data-night]')
    const pet=btn(page,/모찌 쓰다듬기/)
    const initial=await center(pet)
    if (reduce) {
        await page.waitForTimeout(3050)
        assert.deepEqual(await center(pet),initial)
    }
    await shot(page,'room-'+width)
    await btn(page,'공놀이').click()
    await stage.locator('[data-landing]').waitFor()
    const player=btn(page,'모찌 움직이기')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(260)
    assert.ok((await center(player))[0]>initial[0])
    await page.mouse.move(...await center(player))
    await page.mouse.down()
    await page.mouse.move(initial[0]-width*.14,initial[1],{steps:6})
    await page.mouse.up()
    await page.waitForTimeout(375)
    assert.ok((await center(player))[0]<initial[0])
    await page.keyboard.press('Escape')
    await btn(page,'공놀이').waitFor()
    await page.close()
    console.log(width,reduce?'reduced':'standard','keyboard, drag and Escape PASS')
}
try {
    if (!process.argv.includes('--desktop-only')) {
        await checkRoom()
        for (const species of ['cat','dog','bear','hamster','mochi']) await checkMotion(species)
        await checkControls(360,640,true)
    }
    await checkControls(1440,900,false)
    assert.deepEqual(errors,[])
} catch (error) {
    const page=browser.contexts().at(-1)?.pages().at(-1)
    if (page) await shot(page,'failure').catch(()=>{})
    if (errors.length) console.error(errors.slice(0,2))
    throw error
} finally {
    await browser.close()
}
