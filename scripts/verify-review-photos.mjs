import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import sharp from 'sharp'

const base='http://127.0.0.1:'+Number(process.env.PORT||3210)+'/dev/v2-qa?screen='
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
page.setDefaultTimeout(25000)
const getButton=name=>page.getByRole('button',{name,exact:true})
const press=name=>getButton(name).click()
const preview=page.getByRole('dialog',{name:'사진 미리보기'})
const prompt=page.getByRole('dialog',{name:'방문일 확인'})
await page.addInitScript(()=>{
    window.photoActions=[]
    window.addEventListener('qa-photo',event=>window.photoActions.push(event.detail.action))
})
const actions=()=>page.evaluate(()=>window.photoActions)
const attach=async(dates,exclude=false)=>{
    const photos=await Promise.all(dates.map(async(date,i)=>{
        const jpeg=sharp({create:{width:72,height:48,channels:3,background:'#75b1ac'}})
        if(date) jpeg.withExif({IFD2:{DateTimeOriginal:date+' 17:52:10'}})
        return {name:i+'.jpg',buffer:await jpeg.jpeg().toBuffer(),mimeType:'image/jpeg'}
    }))
    await page.getByLabel('사진 추가',{exact:true}).setInputFiles(photos)
    await preview.waitFor()
    if(exclude) await press('현재 사진 제외')
    await press((dates.length-Number(exclude))+'장 추가')
    await preview.waitFor({state:'hidden'})
    assert.deepEqual(await actions(),[])
    assert.equal(await prompt.count(),0)
}
const prepare=async(screen,comment)=>{
    await page.goto(base+screen,{timeout:45000})
    if (screen==='photo') await press('별점 남기기')
    await press('상세 평가')
    const sliders=page.getByRole('slider')
    await sliders.first().waitFor()
    for(const slider of await sliders.all()) await slider.press('End')
    await press(screen==='restaurant'?'서비스':'조용해요')
    await page.locator('#line').fill(comment)
}
const save=async comment=>{
    await press('저장하고 함께 보기')
    await verifyDetail(comment)
}
const verifyDetail=async comment=>{
    await page.locator('dialog article').getByText(comment,{exact:true}).waitFor()
    assert.equal(await page.locator('dialog article img').count(),0)
}
const saveWithPhotos=async (label='저장하고 함께 보기')=>{
    await press(label)
    await page.locator('#line').waitFor({state:'detached'})
    await page.locator('[data-footprints="home"]').waitFor()
    assert.equal(await page.locator('dialog article').count(),0)
}
const reopen=async (comment,date='')=>{
    await press('장소별')
    const list=page.locator('[data-footprints="home"]')
    if (date) await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
    const entry=list.getByRole('button',{name:new RegExp('^소담, 서울 마포구, '+date)}).first()
    await entry.click()
    await verifyDetail(comment)
}
const noPrompt=async()=>{
    await getButton('저장하고 함께 보기').waitFor()
    assert.equal(await prompt.count(),0)
}
try {
    await prepare('restaurant','조명이 포근했어요')
    assert.deepEqual(await page.getByRole('slider').evaluateAll(nodes=>nodes.map(el=>el.getAttribute('aria-label'))),
        ['맛','분위기','가성비','만족도'])
    if(process.argv.includes('--capture')) {
        await page.locator('dialog').last().evaluate(el=>el.scrollTo(0,0))
        await page.screenshot({path:'../qa-buttons/restaurant.png'})
    }
    await save('조명이 포근했어요')

    await prepare('write','사진 없는 후기')
    await save('사진 없는 후기')
    assert.equal(await page.locator('[aria-label^="사진 크게 보기"]').count(),0)
    await press('내 후기 수정')
    await page.locator('#line').fill('사진 없이 수정')
    await press('변경 저장하기')
    await verifyDetail('사진 없이 수정')

    await prepare('photo','한쪽만 첨부')
    await save('한쪽만 첨부')
    await getButton('사진 크게 보기 1장').waitFor()
    await press('내 후기 수정')
    await attach(['2021:03:02'])
    await saveWithPhotos('변경 저장하기')
    await prompt.getByText('2021년 3월 2일로 방문일을 변경할까요?').waitFor()
    await press('기존 날짜 유지')
    await prompt.waitFor({state:'hidden'})
    await reopen('한쪽만 첨부')
    await getButton('사진 크게 보기 2장').waitFor()
    await press('내 후기 수정')
    page.once('dialog',dialog=>dialog.accept())
    await press('내 사진 1 삭제')
    await page.getByText('0 / 10장').waitFor()
    await press('변경 저장하기')
    await getButton('사진 크게 보기 1장').waitFor()
    console.log('PASS no photos, edit, partner-only gallery, last photo removed, known date')

    await prepare('undated','저녁 산책')
    await attach(['2020:01:01','2024:04:02',undefined,'2023:03:01'],true)
    await saveWithPhotos()
    await prompt.getByText('2023년 3월 1일에 방문하셨나요?').waitFor()
    if(process.argv.includes('--capture'))await page.screenshot({path:'../qa-buttons/date.png'})
    await press('네, 이 날짜로 저장')
    await prompt.waitFor({state:'hidden'})
    await reopen('저녁 산책','2023년 3월 1일')
    await page.locator('dialog').getByText('2023년 3월 1일',{exact:true}).waitFor()
    await getButton('사진 크게 보기 3장').waitFor()

    await prepare('undated','날짜 모름')
    await attach([undefined])
    await noPrompt()
    await attach(['2024:07:12'])
    await saveWithPhotos()
    await press('날짜 미상 유지')
    await prompt.waitFor({state:'hidden'})
    await reopen('날짜 모름','날짜 미상')
    await page.locator('dialog').getByText('날짜 미상',{exact:true}).waitFor()
    await getButton('사진 크게 보기 2장').waitFor()
    console.log('PASS undated upload, excluded photo, earliest EXIF, decline, no EXIF, draft retained')
} finally {
    await browser.close()
}
