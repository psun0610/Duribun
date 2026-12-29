import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const url='http://127.0.0.1:'+(process.env.PORT||3276)+'/dev/v2-qa?screen='
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
page.setDefaultTimeout(25000)
const button=name=>page.getByRole('button',{name,exact:true})
const shot=async name=>{
    if(process.argv.includes('--capture'))await page.screenshot({path:'../qa-buttons/'+name+'.png',animations:'disabled'})
}
try {
    await page.goto(url+'recent-pick')
    await button('픽한 곳에서 고르기').waitFor()
    assert.equal(await button('전국 지도').count(),0)
    {
        const key='recent-review'
        await page.goto(url+key)
        const map=page.getByRole('region',{name:'최근 기록'})
        const pin=button('광안리 산책 상세 보기')
        await pin.waitFor()
        await map.locator('[data-skeleton=map]').waitFor({state:'hidden'})
        await button('최근 기록으로 돌아가기').waitFor()
        assert.equal(await button('최근 방문으로 돌아가기').count(),0)
        assert.equal(await pin.getAttribute('data-lng'),'129.1186')
        const center=await map.locator('canvas').first().boundingBox()
        const spot=await pin.boundingBox()
        assert.ok(Math.abs(center.x+center.width/2-spot.x-spot.width/2)<4)
        await shot(key)
        await pin.tap()
        await page.getByRole('dialog').getByText('광안리 산책',{exact:true}).first().waitFor()
        await button('내 후기 수정').waitFor()
        console.log('PASS',key,'Busan centered, pin opens matching detail')
    }

    await page.goto(url+'mixed-dates')
    await button('장소별').tap()
    const unknown=page.getByRole('button',{name:/^연남 책방, .*날짜 미상/}).first()
    await unknown.waitFor()
    assert.equal(await page.getByRole('heading',{name:'날짜 모름',exact:true}).count(),0)
    const sameList=()=>unknown.evaluate(el=>el.parentElement.querySelectorAll(':scope > button').length)
    assert.equal(await sameList(),24)
    await button('장소별 격자 보기').tap()
    await button('장소별 목록 보기').waitFor()
    assert.equal(await sameList(),24)
    await button('장소 검색').tap()
    await page.getByRole('searchbox').fill('연남 책방')
    await unknown.waitFor()
    assert.equal(await sameList(),3)
    await page.goto(url+'empty')
    await button('첫 발자국 남기기').waitFor()
    assert.equal(await button('전국 지도').count(),0)
    assert.equal(await button('최근 기록으로 돌아가기').count(),0)
    console.log('PASS mixed dates in grid, list and search. No home map controls on empty state')
} finally {
    await browser.close()
}
