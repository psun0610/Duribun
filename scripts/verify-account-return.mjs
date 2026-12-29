import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base='http://127.0.0.1:'+(process.env.PORT||3914)
const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
const out=process.env.VISIT_SHOTS
if(out)await mkdir(out,{recursive:true})
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
p.setDefaultTimeout(25000)
const button=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first()
const tap=name=>button(name).tap()
const check=(tab,depth)=>p.waitForFunction(([tab,depth])=>history.state?.journalTab===tab &&
    (history.state?.journalDialog||0)===depth && !document.querySelector('dialog[data-closing]'),[tab,depth])
await p.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
    return route.continue()
})
try{
    await p.goto(base+'/dev/v2-qa?screen=journal',{timeout:90000,waitUntil:'domcontentloaded'})
    await button('마이').waitFor({timeout:50000})
    for(const origin of ['home','map']){
        if(origin==='map')await tap('지도')
        await tap('마이')
        await check('me',0)
        const pet=/의 이름과 모습/
        await tap(pet)
        const editor=p.locator('dialog[aria-label="두리 이름과 모습"] input').first()
        const old=await editor.inputValue()
        await editor.fill('바꾸기전')
        await check('me',1)
        await p.goBack()
        await check('me',0)
        await tap(pet)
        assert.equal(await editor.inputValue(),old)
        await check('me',1)
        await tap('이전')
        await check('me',0)
        await tap('시작 가이드 다시 보기')
        await check('me',1)
        await tap('다음')
        await check('me',2)
        await p.goBack()
        await check('me',1)
        await p.goBack()
        await check('me',0)
        await tap('커플 정보 보기')
        const row=button(/내가 키우는 두리/)
        await row.waitFor()
        for(const width of [320,390]){
            await p.setViewportSize({width,height:844})
            await p.waitForTimeout(320)
            const metrics=await row.evaluate(el=>{
                const rect=el.getBoundingClientRect()
                const center=e=>e.getBoundingClientRect().top+e.getBoundingClientRect().height/2
                return [rect.height,getComputedStyle(el).borderTopWidth,...Array.from(el.children,e=>center(e)-center(el))]
            })
            console.log(width,metrics)
            assert.equal(metrics[1],'0px')
            assert.ok(metrics.slice(2).every(n=>Math.abs(n)<1))
            if(out)await p.screenshot({path:out+'/pair-'+width+'.png'})
        }
        await row.tap()
        await editor.waitFor()
        await check('me',2)
        await p.goBack()
        await check('me',1)
        await row.waitFor()
        await p.goBack()
        await check('me',0)
        await button(pet).waitFor()
        await p.goBack()
        await check(origin,0)
        console.log('PASS',engine.name(),origin)
    }
}catch(error){
    console.log(await p.evaluate(()=>[history.state?.journalTab,history.state?.journalDialog,document.body.innerText.slice(-420)]))
    throw error
}finally{await browser.close()}
