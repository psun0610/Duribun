import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

// Local fixtures only. Server access checks and real account sync run separately.
const root = 'http://127.0.0.1:'+Number(process.env.PORT || 3236)+'/dev/v2-qa?screen=xp'
const captures = process.argv.includes('--capture')
const output = '../qa-closet-app'
if (captures) await mkdir(output,{recursive:true})

async function checkBar(scope, amount) {
    const bar = scope.locator('[role=progressbar]:visible')
    await bar.waitFor()
    assert.equal(await bar.getAttribute('aria-valuenow'),String(amount))
    assert.ok(await bar.evaluate(el=>el.clientWidth>30 && el.firstElementChild.clientWidth<=el.clientWidth))
}

async function verify(browser,width) {
    const page = await browser.newPage({
        viewport:{width,height:width===360?740:width===390?844:950},
        isMobile:width<700,hasTouch:width<700,reducedMotion:'reduce'
    })
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.setDefaultTimeout(12000)
    const button = name => page.getByRole('button',{name,exact:typeof name==='string'})
    const title = page.getByRole('heading',{level:1,name:'모찌의 옷장'})
    const entry = button('성장 보기')
    const mine = button(/두리의 옷장/)
    const activity = page.getByText('경험치 모으기',{exact:true})
    const worn = page.getByRole('img',{name:/고양이.*4단계.*보석 티아라.*하트 포즈/})
    const hasRoute = () => new URL(page.url()).searchParams.get('wardrobe')==='1'
    const checkBackdrop = async file => {
        const stage = page.getByRole('region',{name:'두리 모습'})
        const background = await stage.evaluate(el=>getComputedStyle(el).backgroundImage)
        assert.ok(background.includes('/pet/'+file),background)
        await page.evaluate(async src=>{
            const image = new Image()
            image.src = src
            await image.decode()
        },'/pet/'+file)
    }
    const shot = async label => {
        const text = await page.locator('body').innerText()
        assert.doesNotMatch(text,/\d\s*(?:XP|%|경험치)|[+]\d+|\bXP\b/i)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' overflow at '+width)
        if (captures) await page.screenshot({path:output+'/'+label+'-'+width+'.png'})
    }
    const closet = async amount => {
        await title.waitFor()
        await page.locator('h1:focus').waitFor()
        assert.ok(hasRoute())
        assert.equal(await page.locator('dialog[open]').count(),0)
        assert.equal(await page.getByRole('navigation').count(),0)
        assert.doesNotMatch(await page.locator('body').innerText(),/다녀온 지역|유료 상점|친구 바꾸기|구매 체험|원 결제/)
        await checkBar(page,amount)
    }
    const returned = async (tab,trigger) => {
        await title.waitFor({state:'hidden'})
        await button(tab).and(page.locator('[aria-current="page"]')).waitFor()
        assert.ok(!hasRoute())
        assert.equal(await page.locator('dialog[open]').count(),0)
        if (trigger) await trigger.and(page.locator(':focus')).waitFor()
    }

    await page.goto(root)
    await checkBar(entry,360)
    assert.ok(await entry.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.offsetHeight<55))
    await shot('home')
    await entry.click()
    await closet(360)
    await checkBackdrop('meadow.svg')
    await shot('start')
    await button('지도에서 보기').click()
    assert.equal(await button('지도에서 보기').getAttribute('aria-pressed'),'true')
    await checkBackdrop('wardrobe-map.svg')
    await shot('map-preview')
    await button('크게 보기').click()
    await button('성장 단계').click()
    await button('1단계').press('Enter')
    assert.equal(await button('1단계').getAttribute('aria-pressed'),'true')
    await shot('stage')
    await button('4단계').click()
    await button('성장 단계').click()
    await button('무료 보상').click()
    await button(/보석 티아라/).click()
    await button(/보석 티아라/).click()
    assert.equal(await button(/보석 티아라/).getAttribute('aria-pressed'),'false')
    await button(/보석 티아라/).click()
    await button(/하트 포즈/).click()
    await worn.waitFor()
    await shot('preview')
    await button('우리 두리에 적용').click()
    await button('착용 중').waitFor()
    await button('내 소품').click()
    await worn.waitFor()
    await shot('wear')
    await activity.click()
    await page.getByText('최근 성장 기록',{exact:true}).waitFor()
    const history = page.locator('details[open]').filter({has:activity})
    assert.match(await history.innerText(),/방문 보상\s*1\s*\/\s*3회/)
    assert.match(await history.innerText(),/지도 간식\s*아직/)
    assert.ok(await history.evaluate(el=>{
        const summary = el.querySelector('summary')
        const cells = Array.from(summary.nextElementSibling.children,node=>node.getBoundingClientRect())
        return cells[0].top>=summary.getBoundingClientRect().bottom &&
            cells.every((box,i)=>i%2===0 ||
                (box.left>=cells[i-1].right && Math.abs(box.top-cells[i-1].top)<2))
    }),'weekly activity row alignment at '+width)
    await activity.evaluate(el=>el.scrollIntoView({block:'center'}))
    await shot('activity')
    await activity.click()
    await button('뒤로 가기').click()
    await returned('홈',entry)
    await button('간식 주기').click()
    await page.getByText('간식을 먹었어요!',{exact:true}).waitFor()
    assert.equal(await button('간식 주기').count(),0)

    await button('마이').click()
    await checkBar(mine,360)
    await shot('account')
    await mine.press('Enter')
    await closet(360)
    await worn.waitFor()
    await activity.click()
    assert.match(await history.innerText(),/지도 간식\s*완료/)
    await page.goBack()
    await returned('마이',mine)
    await page.getByRole('button',{name:'두리의 수첩',exact:true}).last().click()
    const book = page.getByRole('dialog',{name:'두리의 수첩'})
    await checkBar(book,360)
    await shot('book')
    await book.getByRole('button',{name:'성장 보기'}).click()
    await closet(360)
    await button('뒤로 가기').press('Enter')
    await returned('마이')

    await page.goto(root+'60')
    await checkBar(entry,60)
    await shot('partial')
    await button('지도').click()
    await checkBar(entry,60)
    await shot('map')
    await entry.click()
    await closet(60)
    await button(/보석 티아라/).click()
    await button(/하트 포즈/).click()
    assert.ok(await button('더 자라면 열려요').isDisabled())
    await shot('locked')
    await button('원래대로').click()
    await button('내 소품').click()
    assert.equal(await button(/보석 티아라/).count(),0)
    await button(/체리 핀/).waitFor()
    await page.goBack()
    await returned('지도',entry)
    await page.goForward()
    await closet(60)
    await page.reload()
    await closet(60)
    await button('뒤로 가기').click()
    await returned('지도')

    await page.goto(root+'&wardrobe=1')
    await closet(360)
    await page.addStyleTag({content:'html { font-size:125%!important }'})
    await shot('large')
    await button('뒤로 가기').click()
    await returned('홈')
    assert.deepEqual(errors,[])
    await page.close()
    console.log('PASS wardrobe routes, activity, equipment, lock, keyboard, large type',width)
}

const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    for (const width of [390,360,768,1024,1440,1920]) await verify(browser,width)
} finally {await browser.close()}
