import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import sharp from 'sharp'

const base='http://127.0.0.1:'+Number(process.env.PORT || 3236)+'/dev/v2-qa?screen=write'
const files=await Promise.all(['#78548b','#42b482','#ffae33'].map(async(background,index)=>({
    name:'photo-'+index+'.jpg',mimeType:'image/jpeg',
    buffer:await sharp({create:{width:60+index*30,height:90,channels:3,background}}).jpeg().toBuffer(),
})))
const browser=process.argv.includes('--webkit') ? await webkit.launch()
    : await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'})
try {
    const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.setDefaultTimeout(25000)
    await page.route('**/api/tiles/**',route=>route.fulfill({status:204}))
    await page.addInitScript(()=>{
        window.photoChanges=[]
        window.addEventListener('qa-photo',event=>window.photoChanges.push(event.detail))
    })
    const changes=()=>page.evaluate(()=>window.photoChanges)
    const dialog=page.getByRole('dialog',{name:'사진 미리보기'})
    const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
    const tap=name=>button(name,dialog).tap()
    const start=async(query='')=>{
        await page.goto(base+query,{timeout:60000})
        await button('상세 평가').click()
        const sliders=page.getByRole('slider')
        await sliders.first().waitFor({timeout:45000})
        for (const slider of await sliders.all()) await slider.press('End')
        await button('조용해요').tap()
        await page.locator('#line').fill('아침 산책')
    }
    const attach=async count=>{
        await page.getByLabel('사진 추가',{exact:true}).setInputFiles(files.slice(0,count))
        await dialog.waitFor()
    }
    const finish=async label=>{
        await tap(label)
        await dialog.waitFor({state:'hidden'})
    }
    const current=index=>dialog.locator('button[aria-current=true][aria-label^="'+index+'번째 사진"]').waitFor()
    const select=async index=>{
        await dialog.getByRole('button',{name:new RegExp('^'+index+'번째 사진')}).tap()
        await current(index)
    }
    const cover='대표 사진으로 설정',selected='대표 사진'
    const check=async(isCover,included)=>{
        const mark=button(isCover?selected:cover,dialog)
        assert.equal(await mark.getAttribute('aria-pressed'),String(isCover))
        assert.equal(await button('공유에 포함',dialog).getAttribute('aria-pressed'),String(included))
        assert.equal(await button('둘만 보기',dialog).getAttribute('aria-pressed'),String(!included))
        if (isCover) assert.equal(await mark.locator('svg').count(),1)
    }
    const checkLayout=async()=>{
        const image=await dialog.getByRole('group',{name:'선택한 사진'}).boundingBox()
        const mark=await button(cover,dialog).boundingBox()
        assert.ok(image.height>0 && image.y+image.height<=mark.y+1,'Cover must not obscure the photo')
        for (const label of [cover,'공유에 포함','둘만 보기','3장 추가']) {
            const accessible=await button(label,dialog).evaluate(el=>{
                const r=el.getBoundingClientRect()
                return r.width>=44 && r.height>=44 && r.left>=0 && r.right<=innerWidth+1 &&
                    r.top>=0 && r.bottom<=innerHeight+1 &&
                    el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
            })
            assert.ok(accessible,label+' must fit the screen and remain tappable')
        }
    }
    const verifyFirst=async id=>{
        const photos=page.getByRole('group',{name:'장소 사진',exact:true})
        await button('사진 관리',photos).click()
        await button(selected,photos).waitFor()
        const image=photos.locator('img').first()
        assert.equal((await image.getAttribute('src')).split('#').at(-1),id)
    }
    const home=page.locator('[data-footprints="home"]').getByRole('button',{name:/^소담, /}).first()
    const progress=home.locator('[role=status][aria-label="후기 저장 중"]')
    const submit=async (label='저장하고 함께 보기')=>{
        await button(label).tap()
        const places=button('장소별')
        if (await places.getAttribute('aria-pressed')!=='true') await places.click()
        await progress.waitFor({timeout:4500})
        assert.equal(await page.locator('dialog[open]').count(),0)
        assert.equal(await page.locator('[data-save-spinner]').count(),0)
        await progress.waitFor({state:'hidden'})
    }

    await start('&slowUpload=1')
    await attach(3)
    await checkLayout()
    await check(false,false)
    await tap(cover)
    await check(true,false)
    await tap(selected)
    await check(false,false)
    await tap(cover)
    await tap('현재 사진 제외')
    await check(false,false)
    await tap('사진 제외 취소')
    await check(false,false)
    await tap(cover)
    await finish('취소')
    assert.deepEqual(await changes(),[])
    await page.getByText('0 / 10장',{exact:true}).waitFor()

    await attach(3)
    await check(false,false)
    await tap('공유에 포함')
    await tap(cover)
    await check(true,true)
    await button(selected,dialog).press('ArrowRight')
    await current(2)
    await check(false,false)
    await tap(cover)
    await select(1)
    await check(false,true)
    await select(2)
    await check(true,false)
    await select(3)
    await check(false,false)
    assert.deepEqual(await changes(),[])
    await finish('3장 추가')
    assert.deepEqual(await changes(),[])
    await submit()
    const log=await changes()
    assert.deepEqual(log.map(row=>row.action),['upload','upload','upload','orderPhotos','setCover'])
    assert.equal(new Set(log.slice(0,3).map(row=>row.photoId)).size,3)
    assert.equal(log[4].photoId,log[1].photoId)
    await home.tap()
    await verifyFirst(log[1].photoId)
    await button('내 후기 수정').tap()
    await page.getByText('3 / 10장',{exact:true}).waitFor()
    assert.equal(await page.getByRole('img',{name:'둘만 보기'}).count(),2)
    assert.equal(await page.getByRole('img',{name:'공유에 포함'}).count(),1)
    await attach(1)
    await tap(cover)
    await finish('1장 추가')
    assert.deepEqual(await changes(),log)
    await submit('변경 저장하기')
    const single=(await changes()).slice(log.length)
    assert.deepEqual(single.map(row=>row.action),['upload','setCover'])
    await home.tap()
    await verifyFirst(single[0].photoId)
    console.log('PASS 320px drafts, no premature writes, background save, edit and cover')

    await page.setViewportSize({width:390,height:844})
    await start('&slowUpload=1&coverConflict=1')
    await attach(2)
    await tap(cover)
    await finish('2장 추가')
    await submit()
    await button('이어서 수정').tap()
    await page.getByText('2 / 10장',{exact:true}).waitFor()
    assert.equal(await page.locator('#line').inputValue(),'아침 산책')
    assert.equal((await changes()).filter(row=>row.action==='upload').length,2)
    await button('저장하고 함께 보기').tap()
    await page.locator('dialog[open]').first().waitFor({state:'hidden'})
    await page.waitForFunction(()=>window.photoChanges.filter(row=>row.action==='setCover').length===2)
    const recovered=await changes()
    assert.deepEqual(recovered.map(row=>row.action),['upload','upload','orderPhotos','setCover','setCover'])
    await progress.waitFor({state:'hidden'})
    await home.tap()
    await verifyFirst(recovered[0].photoId)
    console.log('PASS conflict restores review without reupload')

    await start('&slowUpload=1&uploadFail=1')
    await attach(2)
    await select(2)
    await tap(cover)
    await finish('2장 추가')
    await submit()
    await button('다시 저장').waitFor()
    assert.deepEqual((await changes()).map(row=>row.action),['upload'])
    await submit('다시 저장')
    assert.deepEqual((await changes()).map(row=>row.action),['upload','upload','orderPhotos','setCover'])
    await start('&slowUpload=1&uploadFail=1')
    await attach(2)
    await finish('2장 추가')
    await submit()
    await button('다시 저장').waitFor()
    await home.click()
    await button('별점 남기기').click()
    await page.getByRole('dialog',{name:'저장하지 못한 후기가 있어요'}).waitFor()
    await button('이어서 수정').click()
    await page.getByText('2 / 10장',{exact:true}).waitFor()
    assert.equal(await page.locator('#line').inputValue(),'아침 산책')
    await submit()
    assert.deepEqual((await changes()).map(row=>row.action),['upload','upload','orderPhotos'])
    assert.deepEqual(errors,[])
    console.log('PASS partial upload failure, excluded photo and no stale cover')
} finally {
    await browser.close()
}
