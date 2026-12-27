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
    for(const key of ['recent-review','recent-pick']){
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
        await page.getByRole('dialog',{name:'광안리 산책'}).waitFor()
        if(key==='recent-pick') await button('다녀왔어요').waitFor()
        else await button('내 후기 수정').waitFor()
        console.log('PASS',key,'Busan centered, pin opens matching detail')
    }

    await page.goto(url+'mixed-dates')
    const heading=page.getByRole('heading',{name:'전체 발자국 24',exact:true})
    await heading.waitFor()
    const unknown=page.getByRole('button',{name:/^연남 책방, .*날짜 미상/}).first()
    await unknown.waitFor()
    assert.equal(await page.getByRole('heading',{name:'날짜 모름',exact:true}).count(),0)
    const sameList=()=>unknown.evaluate(el=>el.parentElement.querySelectorAll(':scope > button').length)
    assert.equal(await sameList(),24)
    await button('전체 발자국 정렬, 최신순').tap()
    await button('사진 보기').tap()
    await button('닫기').tap()
    await page.getByRole('dialog').waitFor({state:'hidden'})
    assert.equal(await sameList(),24)
    await page.getByRole('button',{name:/^내 차례/}).tap()
    await button('장소 검색').tap()
    await page.getByRole('searchbox').fill('연남 책방')
    await unknown.waitFor()
    assert.equal(await sameList(),2)
    await page.goto(url+'empty')
    await button('전국 지도').waitFor()
    assert.equal(await button('최근 기록으로 돌아가기').count(),0)
    console.log('PASS mixed dates in album, list, due filter and search. Empty map has no assumed location')
} finally {
    await browser.close()
}
