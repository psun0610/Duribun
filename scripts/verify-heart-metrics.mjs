import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(10000)
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    const base='http://127.0.0.1:'+(process.env.PORT||3276)+'/dev/v2-qa?screen='
    const table=page.getByRole('table')
    const verify=async (score,query)=>{
        const hearts=table.getByRole('img',{name:'5점 만점에 '+score+'점',exact:true}).first()
        await hearts.waitFor()
        assert.equal(await hearts.evaluate(el=>el.nextElementSibling.textContent),score.toFixed(1))
        const cells=await hearts.evaluate(el=>Array.from(el.children,child=>{
            if(child.querySelectorAll('svg').length===2) return 'half'
            return child.firstElementChild.getAttribute('fill')==='currentColor'?'full':'empty'
        }))
        assert.equal(cells.join(' '),query)
    }
    await page.goto(base+'compare')
    const compare=page.getByRole('button',{name:/우리 둘의 별점/})
    await compare.click()
    await page.getByText('항목별 별점 비교').click()
    await verify(4.5,'full full full full half')
    await verify(5,'full full full full full')
    assert.equal(await table.getByRole('img').count(),10)
    await page.getByRole('dialog',{name:'우리 둘의 별점'}).getByRole('button',{name:'내 후기 수정'}).click()
    const slider=page.getByRole('slider',{name:'커피맛'})
    await slider.press('End')
    for(let i=0;i<4;i++) await slider.press('ArrowLeft')
    await page.getByRole('slider',{name:'분위기'}).press('Home')
    await page.getByRole('button',{name:'변경 저장하기'}).click()
    await slider.waitFor({state:'hidden'})
    // Reopen the saved visit from the place tab if photo saving left the detail sheet.
    const showPair=page.getByRole('dialog',{name:'우리 둘의 별점'})
    if (!await page.locator('dialog[open]').count()) {
        await page.getByRole('button',{name:'장소별',exact:true}).click()
        await page.locator('[data-footprints="home"] [aria-label="후기 저장 중"]').waitFor({state:'hidden'})
        await page.locator('[data-footprints="home"]').getByRole('button',{name:/^소담, /}).first().click()
    }
    if (!await showPair.isVisible()) await compare.click()
    if (!await table.isVisible()) await page.getByText('항목별 별점 비교').click()
    await verify(3,'full full full empty empty')
    await verify(.5,'half empty empty empty empty')
    if(process.argv.includes('--capture')) await table.screenshot({path:'../qa-buttons/heart-metrics.png'})
    await table.locator('thead th').last().evaluate(el=>{el.textContent='아주긴이름입니다'.repeat(3)})
    await table.locator('tbody th').last().evaluate(el=>{el.textContent='긴평가항목이름입니다'})
    for (const width of [320,360,390,768,1024,1440,1920]) {
        await page.setViewportSize({width,height:844})
        const valid=await table.evaluate(el=>el.scrollWidth<=el.clientWidth+1 &&
            [...el.querySelectorAll('td,th')].every(cell=>cell.scrollWidth<=cell.clientWidth+1) &&
            [...el.querySelectorAll('[role=img]')].every(row=>
                row.children.length===5 && row.firstElementChild.getBoundingClientRect().width>=14))
        assert.ok(valid,'layout '+width)
    }
    await page.goto(base+'waiting')
    await page.getByText('내 항목별 별점',{exact:true}).click()
    await verify(4.5,'full full full full half')
    assert.equal(await table.getByRole('img').count(),5)
    console.log('PASS shared and own ratings, 0.5/3/4.5/5 hearts, long labels, 320–1920px')
} finally { await browser.close() }
