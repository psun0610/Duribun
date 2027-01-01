import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { chooseRegion } from './choose-option.mjs'

const base='http://127.0.0.1:'+(process.env.PORT||3897)
const output=process.env.DIARY_SHOTS
const engine=process.argv.includes('--webkit') ? webkit : chromium
const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{})
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true})
const errors=[]
const btn=name=>page.getByRole('button',{name,exact:true})
const diary=page.locator('[data-footprints=home]')
const current=()=>page.locator('dialog[open]').last()
const shot=async name=>{
    if (!output) return
    await mkdir(output,{recursive:true})
    await page.screenshot({path:output+'/'+engine.name()+'-'+name+'.png'})
}
const widths=async name=>{
    for(const width of [320,360,390,768,1024,1440,1920]) {
        await page.setViewportSize({width,height:844})
        await page.waitForTimeout(110)
        const overflow=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open],[data-footprints=home]')]
            .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.tagName,e.scrollWidth,e.clientWidth]))
        assert.deepEqual(overflow,[],name+' '+width+JSON.stringify(overflow))
        if (width===320) await shot(name+'-320')
    }
    await page.setViewportSize({width:390,height:844})
}
page.setDefaultTimeout(13000)
page.on('pageerror',err=>errors.push(err.message))
await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
    return route.continue()
})
try {
    await page.goto(base+'/dev/v2-qa?screen=home&dayPick=1',{timeout:90000,waitUntil:'domcontentloaded'})
    await btn('날짜별').waitFor({timeout:30000})
    await diary.locator('[class*="dateCard"]').first().waitFor()
    await page.waitForTimeout(340)
    await shot('home')
    await widths('home')
    const cards=diary.locator('[class*="dateCard"]')
    await cards.first().click()
    await btn('데이트 관리').waitFor()
    await shot('detail')
    await btn('데이트 관리').click()
    await btn('하루 꾸미기').click()
    await widths('edit')
    await page.getByLabel('오늘의 제목').fill('함께한 저녁')
    await page.getByLabel('오늘의 한 줄').fill('“둘이서 그 길을 다시 걸었다.”')
    await current().locator('input[type=time]').first().fill('19:20')
    const covers=current().locator('[aria-label*="대표 사진"]')
    if(await covers.count()>1)await covers.nth(1).click()
    await shot('edit')
    await current().getByRole('button',{name:'저장하기',exact:true}).click()
    await page.getByRole('heading',{name:'함께한 저녁'}).waitFor()
    await current().getByText('19:20').waitFor()
    await shot('saved')
    await current().getByRole('button',{name:'닫기',exact:true}).click()
    await diary.getByText('둘이서 그 길을 다시 걸었다.').waitFor()
    await btn('장소별').click()
    await diary.locator('[aria-label*="정렬"]').click()
    await btn('별점 높은 순').click()
    await widths('places')
    await shot('places')
    await btn('갤러리').click()
    await diary.locator('[class*="photoTile"]').first().waitFor()
    await shot('album')
    await btn('장소 검색').click()
    await page.locator('#visit-search').fill('연남')
    await diary.getByText('연남 책방',{exact:true}).first().waitFor()
    await shot('search')
    await diary.getByRole('button',{name:'닫기'}).click()
    await diary.locator('[class*="photoTile"]').first().waitFor()
    await btn('날짜별').click()
    await cards.nth(1).click()
    const date=await current().locator('time').first().getAttribute('datetime')
    await btn('데이트 관리').click()
    await btn('이 날짜에 장소 추가').click()
    await current().getByText('다녀온 곳 남기기').waitFor()
    await chooseRegion(page,'대구')
    await current().getByLabel('장소명',{exact:true}).fill('중앙떡볶이')
    await btn('주소 검색하기').click()
    await current().getByText('중앙떡볶이 중앙점',{exact:true}).click()
    const expected=date.match(/\d+/g).map(n=>n.padStart(2,'0')).join('-')
    assert.equal(await current().getByLabel('방문 날짜',{exact:true}).inputValue(),expected)
    await shot('add')
    await current().getByText('시간, 사진, 메모 추가',{exact:true}).click()
    await current().locator('input[type="time"]').fill('16:25')
    await current().getByRole('button',{name:'변경',exact:true}).click()
    await current().getByText('중앙떡볶이 공원점',{exact:true}).click()
    await current().getByRole('heading',{name:'중앙떡볶이 공원점'}).waitFor()
    assert.equal(await current().getByLabel('방문 날짜',{exact:true}).inputValue(),expected)
    assert.equal(await current().locator('input[type="time"]').inputValue(),'16:25')
    await shot('existing-pick')
    assert.deepEqual(errors,[])
    console.log('PASS',engine.name(),'day view, edit, sort, grid, album, search, same day entry',date)
} catch(error) {
    console.log((await page.locator('body').innerText()).slice(0,600),errors)
    await shot('failed')
    throw error
} finally {await browser.close()}
