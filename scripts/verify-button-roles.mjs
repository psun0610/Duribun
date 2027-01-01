import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const engine=process.argv.includes('--webkit')?webkit:chromium
const b=await engine.launch(engine===webkit?{}:{channel:'msedge'})
try{
const url='http://127.0.0.1:'+(process.env.PORT||3972)+'/dev/v2-qa?screen=discover'
const open=async javaScriptEnabled=>{
    const p=await b.newPage({viewport:{width:390,height:844},javaScriptEnabled,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    await p.goto(url)
    await p.locator(javaScriptEnabled?'article:not([aria-busy]) [data-photo]':'article[aria-busy] [data-photo]').first().waitFor({timeout:30000})
    return p
}
const [before,after]=await Promise.all([open(false),open(true)])
const measure=p=>p.locator('article:has([data-photo])').first().evaluate(el=>{
    const [author,media,body]=el.children
    return [author,media,media.lastElementChild,body,el].map(n=>['x','y','width','height'].map(k=>Math.round(n.getBoundingClientRect()[k])))
})
for(const width of [320,390,768,1440]){
    for(const p of [before,after])await p.setViewportSize({width,height:844})
    await after.waitForTimeout(250)
    const [a,c]=await Promise.all([measure(before),measure(after)])
    for(const [i,box] of a.entries()){
        assert.ok(box[2]>0 && box[3]>0)
        box.forEach((n,k)=>assert.ok(Math.abs(n-c[i][k])<=1,JSON.stringify({width,i,k,a,c})))
    }
    assert.ok(Math.abs(c[1][2]*10/16-c[1][3])<=1)
    console.log(engine.name(),width,'discover PASS',c[1])
}
const p=after
p.setDefaultTimeout(25000)
const screen=async name=>{
    await p.goto(url.replace('screen=discover','screen='+name))
    await p.waitForLoadState('load')
    await p.waitForTimeout(800)
}
const check=async (locator,icon=false)=>{
    await locator.waitFor()
    for(const width of [320,390,768]){
        await p.setViewportSize({width,height:844})
        await p.waitForTimeout(160)
        await locator.waitFor()
        const style=await locator.evaluate(el=>{
            const s=getComputedStyle(el), box=el.getBoundingClientRect()
            return {w:box.width,h:box.height,gap:s.gap,font:s.fontSize,overflow:el.scrollWidth-el.clientWidth}
        })
        assert.ok(style.h>=44 && style.w>=44 && style.overflow<=1,JSON.stringify(style))
        if(icon) assert.deepEqual([style.w,style.h],[44,44])
        else assert.equal(style.gap,'8px')
        if(await locator.getAttribute('data-button-size')==='filter')assert.equal(style.font,'14px')
    }
}
const button=name=>p.getByRole('button',{name,exact:true}).first()
await check(button('필터'))
await p.locator('article [data-photo] button').first().click()
const slide=p.locator('dialog[open] img').first()
await slide.waitFor()
const box=await slide.boundingBox()
assert.ok(Math.abs(box.width*9/10-box.height)<=1)
await screen('wish')
await p.getByRole('button',{name:'후보 추가'}).and(p.locator(':enabled')).waitFor()
await check(button('필터'))
await check(button('데이트 뽑기'))
await screen('home&page=taste')
await check(button('전체 랭킹'))
await screen('home&page=monthly')
await check(p.getByRole('combobox',{name:'리포트 월'}))
await screen('care&wardrobe=1')
await check(p.getByRole('group',{name:'포즈',exact:true}).getByText('하트 포즈',{exact:true}))
await screen('care&room=1')
await check(button('돌봄 기록'))
await screen('home&page=place/0/photos')
await check(button('내 사진 1 삭제'),true)
console.log(engine.name(),'button sizes PASS')
}finally{await b.close()}
