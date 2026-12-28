import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({channel:'msedge'})
try {
    for (const width of [360,390,768,1024,1440,1920]) {
        const page = await browser.newPage({viewport:{width,height:width<390?720:844},isMobile:width<768,hasTouch:width<768})
        const button = name => page.getByRole('button',{name,exact:true})
        const noWardrobe = async () => {
            assert.equal(await page.locator('#wardrobe-title').count(),0)
            assert.equal(new URL(page.url()).searchParams.has('wardrobe'),false)
        }
        await page.goto('http://127.0.0.1:'+Number(process.env.PORT||3236)+'/dev/v2-qa?first=1')
        await page.getByPlaceholder('커플 이름 입력').fill('여행')
        await button('다음').click()
        await button('강아지').click()
        assert.equal(await button('꾸며보기').count(),0)
        await button('성장 미리보기').waitFor()
        await noWardrobe()
        assert.equal(await button('강아지').getAttribute('aria-pressed'),'true')
        await page.getByRole('button',{name:/님에게 제안하기/}).click()
        await button('가이드 계속 보기').waitFor()
        assert.equal(await button('꾸며보기').count(),0)
        await noWardrobe()
        await page.getByText('강아지',{exact:true}).waitFor()
        await button('가이드 계속 보기').click()
        await button('다음').click()
        const examples=page.getByRole('region',{name:'둘 다 후기를 남긴 예시'})
        await examples.waitFor()
        assert.equal(await examples.locator('p').count(),2)
        assert.equal(await examples.locator('img').count(),2)
        assert.equal(await examples.locator('div:has(> img):has(p)').count(),0)
        await button('홈으로 가기').click()
        const couple=page.locator('header button[aria-label="커플 정보 보기"]')
        await couple.waitFor({state:'attached'})
        if (await couple.isVisible()) {
            await couple.click()
            await button('두리 고르기').waitFor()
        } else {
            await button('마이').click()
            await button('캐릭터 고르기').waitFor()
        }
        await noWardrobe()
        await page.close()
        console.log('PASS first selection and two visible reviews',width)
    }
} finally { await browser.close() }
