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
        await button(selected,photos).waitFor()
        const image=photos.locator('img').first()
        assert.equal((await image.getAttribute('src')).split('#').at(-1),id)
    }
    const save=async id=>{
        await button('저장하고 함께 보기').tap()
        await page.locator('dialog article').getByText('아침 산책',{exact:true}).waitFor()
        await verifyFirst(id)
    }

    await start()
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
    const log=await changes()
    assert.deepEqual(log.map(row=>row.action),['upload','upload','upload','setCover'])
    assert.equal(new Set(log.slice(0,3).map(row=>row.photoId)).size,3)
    assert.equal(log[3].photoId,log[1].photoId)
    assert.equal(log[3].version,log[2].version)
    await save(log[1].photoId)
    await button('내 후기 수정').tap()
    await page.getByText('3 / 10장',{exact:true}).waitFor()
    assert.equal(await page.getByRole('img',{name:'둘만 보기'}).count(),2)
    assert.equal(await page.getByRole('img',{name:'공유에 포함'}).count(),1)
    await attach(1)
    await check(false,false)
    await tap(cover)
    await finish('1장 추가')
    const single=(await changes()).slice(log.length)
    assert.deepEqual(single.map(row=>row.action),['upload','setCover'])
    assert.equal(single[1].photoId,single[0].photoId)
    await button('변경 저장하기').tap()
    await button('내 후기 수정').waitFor()
    await button('닫기').tap()
    const home=page.locator('[data-footprints="home"]').getByRole('button',{name:/^소담, /}).first()
    await home.waitFor()
    assert.equal((await home.locator('img').first().getAttribute('src')).split('#').at(-1),single[0].photoId)
    await home.tap()
    await verifyFirst(single[0].photoId)
    console.log('PASS 320px selection, cancel, scope, IDs, single addition, list and reopened cover')

    await page.setViewportSize({width:390,height:844})
    await start('&coverConflict=1')
    await attach(2)
    await tap(cover)
    await finish('2장 추가')
    const retry=button('대표 사진 다시 설정')
    await retry.waitFor()
    const before=await changes()
    assert.deepEqual(before.map(row=>row.action),['upload','upload','setCover'])
    assert.equal(before[2].photoId,before[0].photoId)
    await retry.tap()
    await retry.waitFor({state:'hidden'})
    const after=await changes()
    assert.deepEqual(after.map(row=>row.action),['upload','upload','setCover','setCover'])
    assert.equal(after[3].photoId,before[0].photoId)
    assert.equal(after[3].version,before[2].version+1)
    await save(before[0].photoId)
    console.log('PASS explicit conflict retry at the next version without re-upload')

    await start('&uploadFail=1')
    await attach(2)
    await select(2)
    await tap(cover)
    await tap('2장 추가')
    await dialog.getByRole('alert').waitFor()
    assert.deepEqual((await changes()).map(row=>row.action),['upload'])
    await finish('취소')
    await page.getByText('1 / 10장',{exact:true}).waitFor()
    await attach(2)
    await tap(cover)
    await tap('현재 사진 제외')
    await finish('1장 추가')
    await page.getByText('2 / 10장',{exact:true}).waitFor()
    assert.deepEqual((await changes()).map(row=>row.action),['upload','upload'])
    assert.deepEqual(errors,[])
    console.log('PASS partial upload failure, excluded photo and no stale cover')
} finally {
    await browser.close()
}
