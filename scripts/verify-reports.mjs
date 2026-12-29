import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {mkdir} from 'node:fs/promises'
const origin='http://127.0.0.1:'+Number(process.env.PORT||3897)
const out='../qa-journal-local'
await mkdir(out,{recursive:true})
const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const issues=[]
    page.on('pageerror',err=>issues.push(err.message))
    await page.route('**/*',r=>{
        const url=new URL(r.request().url())
        return url.origin===origin && !url.pathname.startsWith('/api/') ? r.continue():r.fulfill({status:204})
    })
    page.setDefaultTimeout(15000)
    const go=async url=>{
        await page.goto(origin+url,{timeout:60000,waitUntil:'load'})
        await page.waitForLoadState('networkidle')
    }
    const button=name=>page.getByRole('button',{name,exact:true}).last()
    const click=async name=>{await button(name).click();await page.waitForTimeout(360)}
    const check=async file=>{
        await page.waitForTimeout(650)
        assert.equal(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(n=>n.scrollWidth<=n.clientWidth+1)),true,file+' overflow')
        await page.screenshot({path:out+'/'+engine.name()+'-'+file+'.png'})
    }
    await go('/dev/v2-qa?screen=journal')
    await button('월간 리포트').waitFor()
    await page.waitForTimeout(1200)
    for(const width of [320,360,390,768,1024,1440,1920]){
        await page.setViewportSize({width,height:width>=768?960:844})
        await check('home-'+width)
        await click('월간 리포트')
        await button(width>390?'이달의 한 줄 수정':'이달의 한 줄 남기기').waitFor()
        await check('month-'+width)
        if(width===390){
            await click('다음 장 보기')
            await click('앞장 보기')
            await click('이달의 한 줄 남기기')
            await page.getByRole('textbox',{name:'이달의 한 줄'}).fill('산책하다 발견한 작은 카페')
            await click('저장')
            await button('이달의 한 줄 수정').waitFor()
            await click('닫기')
            await click('월간 리포트')
            await button('이달의 한 줄 수정').waitFor()
        }
        await click('닫기')
        await click('우리 취향')
        await button('전체 랭킹').waitFor()
        await check('taste-'+width)
        await click('다른 취향')
        await click('최애 카페')
        await click('자주 간 곳')
        await click('닫기')
        console.log('PASS',engine.name(),width)
    }
    await page.setViewportSize({width:390,height:844})
    await click('우리 취향')
    await click('전체 랭킹')
    await page.getByRole('heading',{name:'우리 랭킹'}).waitFor()
    await page.goBack()
    await button('우리 취향').waitFor()
    await click('데이트 픽')
    await click('장소 추가')
    await page.getByRole('textbox',{name:'장소명',exact:true}).waitFor()
    await go('/couple/qa?screen=onboarding')
    await click('커플 코드 만들기')
    await click('카카오톡으로 초대')
    await page.getByRole('dialog',{name:'커플 초대장'}).waitFor()
    await check('invite-card')
    await click('닫기')
    await go('/couple/qa?screen=onboarding&test=receiver')
    await click('받은 코드 입력하기')
    const code=page.getByLabel('초대 코드',{exact:true})
    await code.fill('000000')
    await click('초대 확인하기')
    await page.getByRole('alert').first().waitFor()
    await code.fill('K7D2P9')
    await click('초대 확인하기')
    await check('accept')
    await click('연인과 연결하기')
    await page.getByRole('heading',{name:'둘이 연결됐어요'}).waitFor()
    assert.deepEqual(issues,[])
    console.log('PASS report navigation, month edit, quick pick, invitation preview and explicit consent')
}finally{await browser.close()}
