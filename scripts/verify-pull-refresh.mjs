import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const base='http://127.0.0.1:'+(process.env.PORT||3914)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const out=process.env.VISIT_SHOTS
if(out)await mkdir(out,{recursive:true})
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const cdp=await p.context().newCDPSession(p)
const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
const end=()=>touch('touchEnd',[])
async function drag(dy,dx=0,y=32){
    await touch('touchStart',[{x:145,y}])
    for(let i=1;i<=8;i++)await touch('touchMove',[{x:145+dx*i/8,y:y+dy*i/8}])
}
const phase=()=>p.locator('[data-pull-refresh]').getAttribute('data-phase')
const wait=state=>p.locator('[data-pull-refresh][data-phase='+state+']').waitFor({state:'attached',timeout:7000})
let documents=0
p.on('request',r=>{if(r.isNavigationRequest() && r.frame()===p.mainFrame())documents++})
const reads=()=>documents
async function reload(){
    const previous=await p.evaluate(()=>performance.timeOrigin)
    const navigation=p.waitForNavigation({waitUntil:'domcontentloaded',timeout:30000})
    await end()
    await wait('loading')
    await navigation
    await wait('idle')
    assert.ok(await p.evaluate(()=>performance.timeOrigin)>previous)
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('navigation')[0].type),'reload')
}
const shot=async key=>{if(out)await p.screenshot({path:out+'/pull-'+key+'.png'})}
const button=name=>p.getByRole('button',{name,exact:true}).first()
const load=async mode=>{
    await p.goto(base+'/dev/v2-qa?screen=journal&pullTest='+mode,{waitUntil:'domcontentloaded',timeout:90000})
    await button('날짜별').waitFor({timeout:50000})
    await p.waitForTimeout(550)
}
await p.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
    return route.continue()
})
try{
    await load('ok')
    if(process.argv.includes('--record') && out){
        const {default:sharp}=await import('sharp')
        const frames=[],delay=[]
        const take=async(ms=55)=>{
            const png=await p.screenshot({clip:{x:0,y:0,width:390,height:215}})
            frames.push(await sharp(png).removeAlpha().raw().toBuffer())
            delay.push(ms)
        }
        await take(450)
        await touch('touchStart',[{x:145,y:32}])
        for(let i=1;i<=12;i++){
            await touch('touchMove',[{x:145,y:32+i*9}])
            await take()
        }
        await end()
        const start=Date.now()
        while(Date.now()-start<1450){
            const t=Date.now()
            await take()
            delay[delay.length-1]=Math.max(20,Date.now()-t)
        }
        await take(550)
        await sharp(Buffer.concat(frames),{raw:{width:390,height:215*frames.length,channels:3,pageHeight:215}})
            .gif({delay,loop:0}).toFile(out+'/pull.gif')
        console.log('frames',frames.length)
        await load('ok')
    }
    const before=await reads()
    await drag(52)
    assert.equal(await phase(),'pull')
    await shot('drag')
    await end()
    await wait('idle')
    await drag(105)
    await touch('touchMove',[{x:145,y:47}])
    await end()
    await wait('idle')
    await drag(25,90)
    await end()
    await wait('idle')
    const map=await p.locator('[data-pull-ignore]').first().boundingBox()
    await drag(95,0,map.y+20)
    await end()
    await wait('idle')
    await button('장소 추가').tap()
    await p.locator('dialog[open]').first().waitFor()
    await drag(120)
    await end()
    await wait('idle')
    await p.goBack()
    await p.locator('dialog[open]').first().waitFor({state:'hidden'})
    await p.evaluate(()=>scrollTo(0,420))
    await drag(110)
    await end()
    await wait('idle')
    assert.equal(await reads(),before)
    await p.evaluate(()=>scrollTo(0,0))
    await p.waitForTimeout(420)
    await drag(124)
    await reload()
    assert.equal(await reads(),before+1)
    console.log('PASS short, horizontal, map, scrolled, released, duplicate')
    for(const tab of ['데이트 픽','발견','지도','마이']){
        const target=p.locator(tab==='마이'?'header':'nav').getByRole('button',{name:tab,exact:true})
        if(await target.count()===0)throw Error(await p.locator('nav').innerText())
        await target.tap()
        await p.waitForTimeout(600)
        await drag(125)
        await reload()
        assert.equal(await target.getAttribute('aria-current'),'page')
        console.log('PASS',tab)
    }
    const my=p.locator('header').getByRole('button',{name:'마이',exact:true})
    const previous=documents
    await p.context().setOffline(true)
    await drag(120)
    await end()
    await wait('failed')
    assert.equal(await my.getAttribute('aria-current'),'page')
    assert.equal(documents,previous)
    await p.context().setOffline(false)
    await drag(120)
    await reload()
    assert.equal(documents,previous+1)
    assert.equal(await my.getAttribute('aria-current'),'page')
    console.log('PASS transient error and retry')
} catch(e){console.log(await p.evaluate(()=>[scrollY,document.documentElement.dataset.stateReads,document.querySelector('[data-pull-refresh]')?.outerHTML.slice(0,260),document.querySelector('nav')?.innerText]));throw e}
finally{await browser.close()}
