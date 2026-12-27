import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

// Local fixtures only. Server access checks and real account sync run separately.
const root = 'http://127.0.0.1:'+Number(process.env.PORT || 3236)+'/dev/v2-qa?screen=care'
const captures = process.argv.includes('--capture')
const output = process.env.OUTPUT || '../qa-care-closet'
if (captures) await mkdir(output,{recursive:true})

async function checkBar(scope, amount) {
    const bar = scope.locator('[role=progressbar][aria-valuenow="'+amount+'"]:visible')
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
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    page.setDefaultTimeout(15000)
    page.setDefaultNavigationTimeout(45000)
    const button = name => page.getByRole('button',{name,exact:typeof name==='string'})
    const title = page.getByRole('heading',{level:1,name:'모찌의 옷장'})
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
    const entry=button(/모찌 돌보기$/)
    const mine=button(/두리의 옷장/)
    const room=page.getByRole('heading',{name:'모찌',level:1,exact:true})
    const dialog=page.getByRole('dialog',{name:'경험치 모으기'})
    const apply=button('우리 두리에 적용')
    const model=label=>page.getByRole('img',{name:new RegExp('고양이.*'+label)})
    const closet=async()=>{
        await title.waitFor()
        await page.locator('h1:focus').waitFor()
        assert.ok(hasRoute())
        assert.equal(await page.locator('dialog[open]').count(),0)
        assert.equal(await page.getByRole('navigation').count(),0)
        assert.equal(await page.getByRole('progressbar').count(),0)
        assert.doesNotMatch(await page.locator('body').innerText(),/다녀온 지역|유료 상점|친구 바꾸기|구매 체험|원 결제|다음 보상|성장 단계/)
    }
    const returned=async(tab,trigger)=>{
        await title.waitFor({state:'hidden'})
        await button(tab).and(page.locator('[aria-current="page"]')).waitFor()
        assert.ok(!hasRoute())
        assert.equal(await page.locator('dialog[open]').count(),0)
        if (trigger) await trigger.and(page.locator(':focus')).waitFor()
    }
    const activities=async statuses=>{
        await button(/경험치 모으기/).click()
        await dialog.waitFor()
        assert.doesNotMatch(await dialog.innerText(),/단계|미리보기|다음 보상|최근 성장 기록|XP|회|\+/)
        assert.equal(await dialog.getByRole('progressbar').count(),0)
        assert.deepEqual(await dialog.locator('li > :last-child').allTextContents(),statuses)
        for (const name of ['이번 주 활동','오늘 활동']) {
            const rows=dialog.getByRole('list',{name}).getByRole('listitem')
            assert.equal(await rows.count(),3)
            assert.ok(await rows.evaluateAll(list=>list.every(row=>{
                const left=row.children[1].getBoundingClientRect()
                const right=row.lastElementChild.getBoundingClientRect()
                return left.right<=right.left && Math.abs((left.top+left.bottom)-(right.top+right.bottom))<2
            })),'weekly activity alignment at '+width)
        }
        await shot('activity')
        await dialog.getByText('활동 기준',{exact:true}).click()
        await dialog.getByText('보너스',{exact:true}).waitFor()
        assert.match(await dialog.innerText(),/특별 간식은 준비 중/)
        await dialog.getByRole('button',{name:'닫기'}).click()
        await dialog.waitFor({state:'detached'})
    }

    const response=await page.goto(root)
    assert.equal(response.status(),200)
    await checkBar(entry,190)
    await shot('home')
    // Safari leaves focus where it was for a pointer click. Exercise keyboard
    // focus restoration on WebKit as well as pointer navigation on Edge.
    if (browser.browserType().name()==='webkit') await entry.press('Enter')
    else await entry.click()
    await room.waitFor()
    await activities(['완료','완료','미완료','미완료','미완료','미완료'])
    await button('옷장').click()
    await closet()
    await checkBackdrop('wardrobe-room.svg')
    await shot('start')
    await button('지도에서 보기').click()
    assert.equal(await button('지도에서 보기').getAttribute('aria-pressed'),'true')
    await checkBackdrop('wardrobe-map.svg')
    await shot('map-preview')
    await button('크게 보기').click()
    await button(/하트 포즈/).click()
    assert.ok(await apply.isDisabled())
    await button('원래대로').click()
    await button('상점').click()
    await button(/우유 수염 핀/).click()
    await page.getByText(/둘이 쿠키와 우유를 챙긴 날 2\/3일/).waitFor()
    assert.ok(await apply.isDisabled())
    await button(/주먹밥 핀/).click()
    await page.getByText(/서로 다른 음식점 방문 1\/2곳/).waitFor()
    assert.ok(await apply.isDisabled())
    await button(/보석 티아라/).click()
    assert.ok(await apply.isDisabled())
    await shot('locked')
    await button('옷장').click()
    await model('체리 핀').waitFor()
    assert.equal(await button(/보석 티아라/).count(),0)
    await button(/손 인사/).click()
    await button('상점').click()
    await button(/푸딩 모자/).click()
    await model('푸딩 모자.*손 인사').waitFor()
    await shot('preview')
    await button('무료로 받기').click()
    await page.getByText('둘의 옷장에 담았어요.').waitFor()
    await button('원래대로').click()
    await model('체리 핀.*기본').waitFor()
    await button('옷장').click()
    await button(/푸딩 모자/).click()
    await button(/손 인사/).click()
    await apply.click()
    await page.getByText('우리 두리에 적용했어요.').waitFor()
    await model('푸딩 모자.*손 인사').waitFor()
    await shot('wear')
    await page.goBack()
    await room.waitFor()
    await button(/모찌 쓰다듬기, 푸딩 모자/).waitFor()
    await button(/쿠키 무료로 주기/).click()
    await checkBar(button(/경험치 모으기/),190.5)
    await activities(['완료','완료','미완료','완료','미완료','미완료'])
    await button('뒤로 가기').click()
    await returned('홈',entry)
    await checkBar(entry,190.5)
    await button('마이').click()
    await checkBar(mine,190.5)
    await shot('account')
    await mine.press('Enter')
    await closet()
    await model('푸딩 모자.*손 인사').waitFor()
    await button(/푸딩 모자/).click()
    await model('없음.*손 인사').waitFor()
    await apply.click()
    await page.getByText('우리 두리에 적용했어요.').waitFor()
    await page.goBack()
    await returned('마이',mine)
    await button('두리의 수첩').last().click()
    const book = page.getByRole('dialog',{name:'두리의 수첩'})
    await checkBar(book,190.5)
    await book.getByRole('button',{name:/모찌 돌보기/}).click()
    await room.waitFor()
    await button('뒤로 가기').press('Enter')
    await returned('마이')

    await page.goto(root+'&wardrobe=1')
    await closet()
    await page.addStyleTag({content:'html { font-size:125%!important }'})
    await shot('large')
    await page.reload()
    await closet()
    await button('뒤로 가기').click()
    await returned('홈')
    assert.deepEqual(errors,[])
    await page.close()
    console.log('PASS room, activity, wardrobe, claim, equip, lock, keyboard, large type',width)
}

const browser = await (process.argv.includes('--webkit') ? webkit.launch() :
    chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'}))
try {
    for (const width of [390,360,768,1024,1440,1920]) await verify(browser,width)
} finally {await browser.close()}
