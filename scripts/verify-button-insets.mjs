import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const base='http://127.0.0.1:'+(process.env.PORT||3914)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const verbose=process.argv.includes('--all')
const failures=[]
async function check(width){
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:width<720,reducedMotion:'reduce'})
    page.setDefaultTimeout(18000)
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!==base || url.pathname.startsWith('/api/'))return route.fulfill({status:204})
        return route.continue()
    })
    const button=name=>page.getByRole('button',{name,exact:true}).first()
    const scan=async name=>{
        await page.evaluate(()=>document.fonts.ready)
        await page.waitForTimeout(600)
        const result=await page.evaluate(()=>{
            const root=Array.from(document.querySelectorAll('dialog[open]')).at(-1)||document
            const rows=[]
            for(const el of root.querySelectorAll('button,a[href],[role="button"]')){
                if(!el.offsetHeight||el.closest('nav,[role=navigation],[hidden],[inert],aside[aria-label="지도 출처"],[class*="Account_group"],[class*="Summary_links"]'))continue
                if(el.matches('[class*="Journal_brand"],[class*="Journal_mini"],[class*="VisitMarkers_"],[data-notebook-trigger]'))continue
                // Some controls have a 44px transparent hit area around a visible chip.
                const chip=el.querySelector(':scope > span:only-child')
                const style=getComputedStyle(chip && parseFloat(getComputedStyle(chip).borderTopLeftRadius)?chip:el)
                if(style.visibility==='hidden'||!parseFloat(style.borderTopLeftRadius))continue
                const text=el.innerText?.replace(/\s+/g,' ').trim()
                if(!text)continue
                const [t,r,b,l]=[style.paddingTop,style.paddingRight,style.paddingBottom,style.paddingLeft].map(parseFloat)
                const id=el.className.split(' ').map(token=>token.split('__')[0]).join(' ')
                rows.push({text:text.slice(0,32),id,w:el.offsetWidth,h:el.offsetHeight,t,r,b,l})
            }
            return rows
        })
        const bad=result.filter(item=>Math.min(item.l,item.r)<=Math.max(item.t,item.b))
        console.log(width,name,result.length,bad.length)
        for(const row of verbose?result:bad)console.log(row.text,row.id,row.w+'×'+row.h,[row.t,row.r,row.b,row.l].join('/'))
        for(const item of bad)failures.push([name,width,item.text])
    }
    try{
        if(!process.argv.includes('--login-only')){
        await page.goto(base+'/dev/v2-qa?screen=journal',{waitUntil:'domcontentloaded',timeout:90000})
        await button('날짜별').waitFor({timeout:45000})
        await scan('홈')
        for(const tab of ['지도','데이트 픽','마이','홈']){
            await (tab==='마이'?page.locator('header'):page.locator('nav')).getByRole('button',{name:tab,exact:true}).tap()
            if(tab!=='홈')await scan(tab)
        }
        await button('우리 취향').tap()
        await page.getByRole('group',{name:'취향별 추억'}).waitFor()
        await scan('우리 취향')
        }
        if(!process.argv.includes('--journal-only')){
            const login=await page.goto(base+'/login',{waitUntil:'domcontentloaded',timeout:90000})
            assert.equal(login.status(),200,'login not available')
            await page.getByRole('heading',{name:'둘만의 데이트 지도',level:1}).waitFor()
            await scan('로그인')
        }
    }finally{await page.close()}
}
try{
    for(const width of process.env.WIDTH?[Number(process.env.WIDTH)]:[320,390])await check(width)
    assert.deepEqual(failures,[])
}finally{await browser.close()}
