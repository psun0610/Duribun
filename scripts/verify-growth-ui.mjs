import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const root='http://127.0.0.1:'+Number(process.env.PORT || 3236)+'/dev/v2-qa?screen=xp'
const browser=await chromium.launch({channel:'msedge'})
const capture=process.argv.includes('--capture')
if (capture) await mkdir('../qa-xp/final',{recursive:true})
try {
    for(const width of [390,360,768,1024,1440,1920]) {
        const page=await browser.newPage({viewport:{width,height:width===360?740:width===390?844:950},
            isMobile:width<700,hasTouch:width<700,reducedMotion:'reduce'})
        page.setDefaultTimeout(12000)
        const button=name=>page.getByRole('button',{name})
        const shot=async label=>{
            if (capture) await page.screenshot({path:'../qa-xp/final/'+label+'-'+width+'.png'})
        }
        const dialog=page.getByRole('dialog',{name:'두리의 성장 여행'})
        const fits=async()=>assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        await page.goto(root)
        const entry=button('성장 보기 362 XP')
        await entry.waitFor()
        assert.ok(await entry.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.offsetHeight<55))
        await page.waitForTimeout(500)
        await shot('home')
        await entry.click()
        await dialog.waitFor()
        await fits()
        await shot('journey')
        await button('보석 티아라').click()
        await button('하트 포즈').click()
        await shot('preview')
        await button('우리 두리에 적용').click()
        await button('착용 중').waitFor()
        await shot('wear')
        await page.getByText('경험치 모으기',{exact:true}).click()
        await dialog.locator('summary').evaluate(el=>el.scrollIntoView({block:'start'}))
        await shot('rewards')
        await page.keyboard.press('Escape')
        await button('간식 주기').click()
        await button('성장 보기 364 XP').waitFor()
        assert.equal(await button('간식 주기').count(),0)
        await button('마이').click()
        await button('두리의 성장 여행').click()
        await button('착용 중').waitFor()
        await dialog.getByRole('img',{name:/고양이.*4단계.*보석 티아라.*하트 포즈/}).waitFor()
        await page.goto(root+'60')
        await button('성장 보기 60 XP').click()
        await button('보석 티아라').click()
        await button('하트 포즈').click()
        assert.ok(await button('360 XP에 열려요').isDisabled())
        await fits()
        await shot('locked')
        await page.addStyleTag({content:'html { font-size:125%!important }'})
        await fits()
        await shot('large')
        await page.close()
        console.log('PASS growth, lock, snack, shared style, large type',width)
    }
} finally {await browser.close()}
