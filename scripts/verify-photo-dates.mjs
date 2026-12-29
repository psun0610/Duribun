import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import sharp from 'sharp'

const origin='http://127.0.0.1:'+Number(process.env.PORT || 3236)
const wk=process.argv.includes('--webkit')
const browser=wk ? await webkit.launch() : await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        reducedMotion:'reduce',serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.setDefaultTimeout(25000)
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!==origin) return route.abort()
        return url.pathname.startsWith('/api/') ? route.fulfill({status:204}) : route.continue()
    })
    await page.addInitScript(()=>{
        window.photoChanges=[]
        window.addEventListener('qa-photo',event=>window.photoChanges.push(event.detail))
    })
    const log=()=>page.evaluate(()=>window.photoChanges)
    const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
    const press=(name,scope)=>button(name,scope).click()
    const preview=page.getByRole('dialog',{name:'사진 미리보기'})
    const prompt=page.getByRole('dialog',{name:'방문일 확인'})
    const hero=page.getByRole('group',{name:'장소 사진',exact:true})
    const gallery=page.getByRole('dialog',{name:'사진 크게 보기'})
    const saveLabel='저장하고 함께 보기'
    const original='2023년 8월 19일'
    const begin=async(query='')=>{
        await page.goto(origin+'/dev/v2-qa?screen=write&visitDate=2023-08-19'+query,
            {timeout:90000,waitUntil:'domcontentloaded'})
        const stars=page.getByRole('slider')
        await stars.first().waitFor()
        for(const star of await stars.all()) await star.press('End')
        await press('조용해요')
        await page.locator('#line').fill('봄 산책')
    }
    const attach=async dates=>{
        const files=await Promise.all(dates.map(async(day,i)=>{
            const jpeg=sharp({create:{width:90+i*10,height:80,channels:3,background:'#598971'}})
            if(day) jpeg.withExif({IFD2:{DateTimeOriginal:day+' 17:52:10'}})
            return {name:i+'.jpg',buffer:await jpeg.jpeg().toBuffer(),mimeType:'image/jpeg'}
        }))
        await page.getByLabel('사진 추가',{exact:true}).setInputFiles(files)
        await preview.waitFor()
    }
    const finish=async label=>{
        await press(label,preview)
        await preview.waitFor({state:'hidden'})
    }
    const noPrompt=async()=>{
        await button(saveLabel).waitFor()
        assert.equal(await prompt.count(),0)
    }
    const answer=async(date,label)=>{
        await prompt.getByText(date+'로 방문일을 변경할까요?',{exact:true}).waitFor()
        await press(label,prompt)
        await prompt.waitFor({state:'hidden'})
    }
    const save=async()=>{
        await noPrompt()
        assert.deepEqual(await log(),[])
        assert.equal(await page.locator('#line').inputValue(),'봄 산책')
        await press(saveLabel)
        await page.locator('#line').waitFor({state:'detached'})
        await page.locator('[data-footprints="home"]').waitFor()
        assert.equal(await page.locator('dialog article').count(),0)
    }
    const reopen=async date=>{
        await press('장소별')
        await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
        const entry=page.locator('[data-footprints="home"]').getByRole('button',{
            name:new RegExp('^소담, 서울 마포구, '+date+', 둘의 평균'),
        })
        await entry.click()
        await page.locator('dialog article').getByText('봄 산책',{exact:true}).waitFor()
        await page.locator('dialog').getByText(date,{exact:true}).first().waitFor()
    }
    const caption=async(scope,day)=>{
        const labels=scope.locator('time')
        if(day) {
            await scope.getByText(day+' 촬영',{exact:true}).waitFor()
            const iso=day.slice(0,-1).split('. ').map(v=>v.padStart(2,'0')).join('-')
            assert.equal(await labels.getAttribute('datetime'),iso)
        }
        assert.equal(await labels.count(),day?1:0)
    }
    const dragFirstBehindSecond=async()=>{
        const strip=preview.getByRole('group',{name:'사진 목록'})
        const thumbs=strip.locator('button img')
        const sources=()=>thumbs.evaluateAll(images=>images.map(img=>img.src))
        const before=await sources()
        const a=await thumbs.first().boundingBox(),b=await thumbs.nth(1).boundingBox()
        await page.mouse.move(a.x+a.width/2,a.y+a.height/2)
        await page.mouse.down()
        await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6})
        await page.mouse.up()
        assert.deepEqual(await sources(),[before[1],before[0],...before.slice(2)])
        assert.equal(await button('대표 사진',preview).getAttribute('aria-pressed'),'true')
    }

    await begin()
    // The earliest date is neither first, last nor the chosen cover.
    await attach(['2021:04:05','2022:03:04','2020:01:02',undefined])
    await press('대표 사진으로 설정',preview)
    await dragFirstBehindSecond()
    await finish('4장 추가')
    await save()
    await answer('2020년 1월 2일','변경하기')
    const changes=await log()
    const uploaded=changes.filter(event=>event.action==='upload')
    assert.equal(uploaded.length,4)
    assert.equal(changes.find(event=>event.action==='setCover')?.photoId,uploaded[1].photoId)
    await reopen('2020년 1월 2일')
    await press('사진 관리',hero)
    await button('대표 사진',hero).waitFor()
    await caption(hero,'2021. 4. 5.')
    await press('다음 장소 사진',hero)
    await caption(hero,'2022. 3. 4.')
    await press('다음 장소 사진',hero)
    await caption(hero,'2020. 1. 2.')
    await press('사진 크게 보기 4장',hero)
    await caption(gallery,'2020. 1. 2.')
    await press('다음 사진',gallery)
    await gallery.getByText('4 / 4',{exact:true}).waitFor()
    await caption(gallery)
    await press('사진 닫기',gallery)
    await gallery.waitFor({state:'hidden'})
    await hero.getByText('4/4',{exact:true}).waitFor()
    await caption(hero)
    console.log('PASS earliest original date, drag, independent cover, active detail and full-screen dates')

    await begin()
    await attach(['2019:01:01'])
    await finish('취소')
    await noPrompt()
    assert.deepEqual(await log(),[])
    await attach(['2018:03:02','2023:08:19','2023:08:20','2021:02:29','2099:02:01',undefined])
    await press('현재 사진 제외',preview)
    await finish('5장 추가')
    await save()
    await reopen(original)
    assert.equal(await prompt.count(),0)
    console.log('PASS cancelled, excluded, equal, later, invalid, future and missing dates')

    await begin('&uploadFail=1')
    await attach(['2021:04:05','2017:02:02'])
    await finish('2장 추가')
    await save()
    await button('다시 저장').waitFor()
    assert.equal(await prompt.count(),0)
    assert.equal((await log()).filter(event=>event.action==='upload').length,1)
    await press('다시 저장')
    await answer('2017년 2월 2일','기존 날짜 유지')
    assert.equal((await log()).filter(event=>event.action==='upload').length,2)
    await reopen(original)
    await caption(hero,'2021. 4. 5.')
    assert.deepEqual(errors,[])
    console.log('PASS',wk?'WebKit':'Edge','partial upload waits for retry, no duplicate uploads, declined visit date stays intact')
} finally {
    await browser.close()
}
