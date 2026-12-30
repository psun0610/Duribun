import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const origin='http://127.0.0.1:'+Number(process.env.PORT||3897)
for (const [engine,width] of [[chromium,390],[webkit,320],[chromium,1440]]) {
    const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
    try {
        const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        page.setDefaultTimeout(35000)
        await page.route('**/*',r=>{
            const u=new URL(r.request().url())
            return u.origin===origin&&!u.pathname.startsWith('/api/') ? r.continue() : r.fulfill({status:204})
        })
        const btn=name=>page.getByRole('button',{name,exact:true})
        const sheet=()=>page.getByRole('dialog')
        const tap=async name=>btn(name).first().tap()
        const capture=async name=>{
            if(process.env.SOCIAL_SHOTS)await page.screenshot({path:process.env.SOCIAL_SHOTS+'/'+width+'-'+name+'.png'})
        }
        try {
            await page.goto(origin+'/dev/v2-qa?screen=discover',{waitUntil:'domcontentloaded',timeout:90000})
            await page.getByText('소담식당',{exact:true}).first().waitFor()
            await capture('feed')
            await tap('친구 관리')
            await tap('친구 초대 또는 코드 입력')
            await tap('받은 코드 입력하기')
            await page.getByLabel('친구 코드',{exact:true}).fill('ABCDEF')
            await capture('code')
            await tap('친구 확인하기')
            await sheet().getByRole('alert').waitFor()
            await page.getByLabel('친구 코드',{exact:true}).fill('H7Q2M9')
            await tap('친구 확인하기')
            await btn('친구 맺기').waitFor()
            await capture('friend')
            await tap('친구 맺기')
            await sheet().getByText('내 친구 2').waitFor()
            await sheet().getByRole('button',{name:'뒤로',exact:true}).tap()
            await tap('필터')
            await tap('친구')
            await tap('후기 1개 보기')
            assert.equal(await page.locator('article:visible').count(),1)
            await tap('필터 1')
            await tap('초기화')
            await tap('후기 2개 보기')
            await tap('팔로우')
            await btn('팔로잉').waitFor()
            await page.locator('article').first().getByRole('button',{name:'데이트 픽'}).tap()
            await page.getByRole('combobox',{name:'지역'}).tap()
            await page.getByRole('option',{name:'서울'}).tap()
            await page.getByLabel('장소명',{exact:true}).fill('나의 소담')
            await tap('저장하기')
            await btn('저장됨').waitFor()
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
            await page.goto(origin+'/dev/v2-qa?screen=me',{waitUntil:'domcontentloaded',timeout:90000})
            await tap('추천 공유 설정')
            await tap('친구 커플')
            await capture('sharing')
            await tap('설정 저장')
            await tap('추천 공유 설정')
            await sheet().getByRole('button',{name:'친구 커플',pressed:true}).waitFor()
            if (width===390) {
                const qa=screen=>page.goto(origin+'/dev/v2-qa?screen='+screen,{waitUntil:'domcontentloaded',timeout:90000})
                await qa('discover&socialPages=1')
                await page.getByText('밤비와 토리',{exact:true}).first().tap()
                await tap('게시물 더 보기')
                await sheet().getByRole('button',{name:'소담 8호점'}).waitFor()
                await sheet().getByRole('button',{name:'닫기'}).tap()
                await page.getByRole('searchbox').fill('8호점')
                await tap('추천 더 보기')
                await page.getByText('소담 8호점',{exact:true}).waitFor()
                await qa('compare&socialPreview=1')
                await page.getByRole('button',{name:'장소 관리'}).first().tap()
                await tap('추천 카드 미리보기')
                const preview=page.getByRole('dialog',{name:'추천 카드 미리보기'})
                await preview.getByText('평균 4.8').waitFor()
                assert.doesNotMatch(await preview.innerText(),/창가에 오래|해 질 때/)
                await capture('projection')
            }
            assert.deepEqual(errors,[])
            console.log('PASS social',width,engine.name())
        } catch (e) {
            console.log(errors,(await page.locator('body').innerText()).slice(0,510))
            await capture('issue')
            throw e
        }
    } finally {await browser.close()}
}
