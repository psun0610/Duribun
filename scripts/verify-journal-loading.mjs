import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const safari=process.argv.includes('--webkit')
const browser=await (safari?webkit:chromium).launch(safari?{}:{channel:process.env.BROWSER_CHANNEL || 'msedge'})
const base='http://127.0.0.1:'+(process.env.PORT || 3176)+'/dev/v2-qa?screen='
const viewport={width:390,height:844}
async function local(page) {
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.hostname!=='127.0.0.1') return route.abort()
        return url.pathname.startsWith('/api/')?route.fulfill({status:204}):route.continue()
    })
}
try {
    // Check server HTML without allowing hydration to mask the initial frame.
    const initial=await browser.newPage({viewport,javaScriptEnabled:false})
    await local(initial)
    const cases=[
        ['home','우리의 발자국'],['wish','데이트 픽'],['discover','친구 관리'],['me','앱 설정'],
        ['map','우리의 발자국'],['care&wardrobe=1','옷장'],['care&room=1','둘의 방'],
        ['detail','장소 상세'],['write','만족도'],['add','어디에 남길까요?'],
        ['home&page=monthly','월간 리포트'],['home&page=taste','취향 일치도'],
        ['me&page=push','개별 알림'],['me&page=sharing','추천 공유 설정'],
        ['discover&page=friends','친구 초대 또는 코드 입력'],['home&page=book','수첩'],
        ['home&page=add/visited','어디에 다녀왔나요?'],['home&page=add/candidate','어디에 가고 싶나요?'],
        ['home&page=place/0','장소 상세'],['home&page=place/0/photos','사진 추가 및 관리'],
        ['home&page=place/0/write','만족도'],['home&page=day/2026-12-30','12월 30일'],
        ['home&page=day/2026-12-30/edit','방문 순서'],
    ]
    for(const [query,title] of cases) {
        await initial.goto(base+query,{waitUntil:'domcontentloaded'})
        const text=await initial.locator('body').innerText()
        if(title==='만족도') assert.equal(await initial.getByRole('slider',{name:'만족도'}).count(),1)
        else if(title==='취향 일치도') assert.equal(await initial.locator('[aria-label="리포트 불러오는 중"]').count(),1)
        else if(title==='장소 상세') assert.equal(await initial.locator('[data-skeleton="recordBody"]').count(),1)
        else assert.ok(text.includes(title),query+' '+text.slice(0,150))
        assert.ok(await initial.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),query)
    }
    console.log('PASS',cases.length,'server frames')
    const page=await browser.newPage({viewport})
    await local(page)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
        window.entries=[]
        const animate=Element.prototype.animate
        Element.prototype.animate=function(frames,options) {
            if(this.matches('dialog[data-page-path]')) window.entries.push(this.dataset.pagePath)
            return animate.call(this,frames,options)
        }
    })
    page.setDefaultTimeout(14000)
    for (const query of ['detail&slowDetail','home&page=place/0/write&slowDetail','home&page=place/0/photos&slowDetail','home&page=day/2026-12-30/edit','home&page=monthly','home&page=taste','home&page=add/visited']) {
        await page.goto(base+query)
        for (const reload of [false,true]) {
            if(reload) await page.reload()
            const path=new URL(base+query).searchParams.get('page') || 'place/0'
            await page.locator('dialog[open][data-page-path="/app/journal/'+path+'"]').waitFor()
            if(query.includes('slowDetail')) await page.getByRole('button',{name:'장소 관리',includeHidden:true}).first().waitFor({state:'attached'})
            await page.locator('dialog[open] [data-skeleton=recordBody],dialog[open] [data-skeleton=results]').first().waitFor({state:'hidden'})
            await page.waitForTimeout(300)
            assert.deepEqual(await page.evaluate(()=>window.entries),[],query)
        }
        console.log('PASS',query,'direct and refresh')
    }
    assert.deepEqual(errors,[])
} finally {
    await browser.close()
}
