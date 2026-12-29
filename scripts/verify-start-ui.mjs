// Run against a localhost-only Next.js development server. No mail requests or real user records.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 3210)
const output = '../ux13-after/'
const capture = process.argv.includes('--capture')
if (capture) await mkdir(output, {recursive:true})
const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [360,390,768,1024,1440,1920]
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'})
try {
    for (const width of widths) {
        const page = await browser.newPage({
            viewport:{width,height:width===360 ? 740 : width===390 ? 844 : 950},
            reducedMotion:'reduce', hasTouch:width<870, isMobile:width<870,
        })
        const errors = []
        page.on('pageerror', error=>errors.push(error.name))
        page.setDefaultTimeout(13000)
        const button = name=>page.getByRole('button',{name,exact:true})
        const click = name=>button(name).click()
        const open = async path=>{
            const response = await page.goto(origin+path, {timeout:45000})
            assert.equal(response.status(),200,path)
            assert.equal(page.url(),origin+path)
        }
        let count = 0
        const inspect = async (name, title) => {
            await page.getByRole('heading',{name:title,level:1}).waitFor()
            const result = await page.evaluate(async()=>{
                await document.fonts.ready
                const visible = el=>el.getClientRects().length && el.getBoundingClientRect().width>0
                const images = [...document.querySelectorAll('main img')].filter(visible)
                await Promise.all(images.map(el=>el.decode().catch(()=>{})))
                return {
                    overflow: Math.max(0,document.documentElement.scrollWidth-innerWidth),
                    broken: images.filter(el=>!el.naturalWidth).length,
                    unnamed: [...document.querySelectorAll('main button')].filter(visible)
                        .filter(el=>!el.innerText.trim() && !el.getAttribute('aria-label')).length,
                }
            })
            assert.deepEqual(result,{overflow:0,broken:0,unnamed:0},width+' '+name+' '+JSON.stringify(result))
            if (capture) await page.screenshot({path:output+width+'-'+name+'.png',animations:'disabled',
                style:'nextjs-portal{display:none!important}'})
            count++
        }
        const checkKeyboard = async locator=>{
            if(width!==360) return
            const viewport=page.viewportSize()
            await page.setViewportSize({width,height:375})
            await locator.focus()
            await locator.scrollIntoViewIfNeeded()
            const box=await locator.boundingBox()
            assert.ok(box.y>=0 && box.y+box.height<=375)
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
            await page.setViewportSize(viewport)
        }
        if (!process.argv.includes('--join-only')) {
            await open('/login')
            await inspect('login','둘만의 데이트 지도')
            const wave=button('두리에게 인사하기').first()
            const pet=wave.locator('img')
            const first=await pet.getAttribute('src')
            await wave.click()
            await page.waitForFunction(src=>Array.from(document.querySelectorAll('main button img'))
                .some(el=>el.src.includes('/duri/') && el.getAttribute('src')!==src),first)
            for (const [mode,title] of [['email','이메일 로그인'],['signup','회원가입'],
                ['forgot','비밀번호 찾기'],['password','새 비밀번호']]) {
                await open('/login?mode='+mode)
                await inspect(mode,title)
                const fields = page.locator('main input:visible')
                await checkKeyboard(fields.last())
                if (mode!=='forgot') assert.ok(await page.locator('main input[type=password]').count())
            }
        }
        await open('/couple/qa?screen=profile')
        await inspect('profile','내 프로필')
        const name=page.getByLabel('닉네임',{exact:true})
        await checkKeyboard(name)
        await name.fill('가'.repeat(21))
        assert.ok(await button('다음').isDisabled())
        await name.fill('둘이')
        assert.ok(await button('다음').isDisabled())
        await page.getByLabel('생년월일',{exact:true}).fill('2000-02-29')
        assert.ok(await button('다음').isEnabled())
        await open('/couple/qa?screen=onboarding')
        await inspect('connect','연인과 연결해요')
        await page.waitForLoadState('networkidle')
        const actions = page.locator('main button').filter({hasText:/^(커플 코드 만들기|받은 코드 입력하기)$/})
        const layout = await actions.evaluateAll(buttons=>buttons.map(button=>{
            const icon = button.querySelector('svg')
            const text = document.createRange()
            text.selectNodeContents(button.lastChild)
            return [button.offsetWidth,button.offsetHeight,getComputedStyle(button).borderRadius,
                Math.round(text.getBoundingClientRect().left-icon.getBoundingClientRect().right)]
        }))
        assert.equal(layout.length,2)
        assert.deepEqual(layout[0],layout[1])
        assert.deepEqual(layout[0].slice(1),[52,'14px',8])
        await click('받은 코드 입력하기')
        await button('초대 확인하기').waitFor()
        await click('뒤로')
        await click('커플 코드 만들기')
        await inspect('pending','초대장을 보내세요')
        assert.equal(await page.getByLabel('커플 이름',{exact:true}).count(),0)
        await click('내 초대 취소')
        await inspect('cancel','내 초대를 취소할까요?')
        await click('초대 유지하기')
        await click('내 초대 취소')
        await click('취소하고 받은 코드 입력하기')
        await inspect('code','받은 코드 입력')
        const code=page.getByLabel('초대 코드',{exact:true})
        assert.equal(await code.count(),1)
        await checkKeyboard(code)
        await code.fill('a12')
        assert.ok(await button('초대 확인하기').isDisabled())
        await code.fill('999999')
        await click('초대 확인하기')
        await page.getByRole('alert').first().waitFor()
        await code.fill('K7D2P9')
        await click('초대 확인하기')
        await click('연인과 연결하기')
        await inspect('together','둘이 연결됐어요')
        assert.equal(await page.getByRole('link',{name:'홈으로 가기'}).getAttribute('href'),'/dev/v2-qa?screen=empty')
        assert.deepEqual(errors,[])
        console.log('PASS',width,count,'screens')
        await page.close()
    }
} finally {
    await browser.close()
}
