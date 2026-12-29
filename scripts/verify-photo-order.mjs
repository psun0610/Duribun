import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import sharp from 'sharp'

const origin='http://127.0.0.1:'+Number(process.env.PORT||3236)
const files=await Promise.all(['#054363','#74bd92','#ef9156','#e04766','#ffe358','#a8aacc','#8459a9'].map(
    async(background,i)=>({name:'order-'+i+'.jpg',mimeType:'image/jpeg',
        buffer:await sharp({create:{width:75+i*12,height:100,channels:3,background}}).jpeg().toBuffer()})))
const isWebKit=process.argv.includes('--webkit')
const browser=isWebKit ? await webkit.launch() : await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})

try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
        reducedMotion:'reduce',serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.setDefaultTimeout(25000)
    page.setDefaultNavigationTimeout(90000)
    await page.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!==origin) return route.abort()
        return url.pathname.startsWith('/api/') ? route.fulfill({status:204}) : route.continue()
    })
    await page.addInitScript(()=>{
        window.photoChanges=[]
        window.addEventListener('qa-photo',event=>window.photoChanges.push(event.detail))
    })
    const changes=()=>page.evaluate(()=>window.photoChanges)
    const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
    const click=(name,scope)=>button(name,scope).click()
    const preview=page.getByRole('dialog',{name:'사진 미리보기'})
    const edit=page.getByRole('dialog',{name:'사진 순서 변경'})
    const rail=page.getByRole('group',{name:'사진 목록',exact:true})
    const tile=i=>rail.getByRole('button').nth(i)
    const sources=()=>rail.locator('button img').evaluateAll(images=>images.map(img=>img.src))
    const ids=scope=>scope.locator('img').evaluateAll(images=>images.map(img=>img.src.split('#').at(-1)))
    const hero=page.getByRole('group',{name:'장소 사진',exact:true})
    const home=page.locator('[data-footprints="home"]').getByRole('button',{name:/^소담, /}).first()
    const front='사진 앞으로 이동',back='사진 뒤로 이동'
    const open=screen=>page.goto(origin+'/dev/v2-qa?screen='+screen)
    const begin=async(query='')=>{
        await open('write'+query)
        const stars=page.getByRole('slider')
        await stars.first().waitFor()
        for(const star of await stars.all()) await star.press('End')
        await click('조용해요')
        await page.locator('#line').fill('사진 순서 확인')
    }
    const attach=async count=>{
        await page.getByLabel('사진 추가',{exact:true}).setInputFiles(files.slice(0,count))
        await preview.waitFor()
        await tile(count-1).waitFor()
        const originals=await sources()
        assert.equal(new Set(originals).size,count)
        return originals
    }
    const finish=async count=>{
        await click(count+'장 추가',preview)
        await preview.waitFor({state:'hidden'})
        await page.getByText(count+' / 10장',{exact:true}).waitFor()
        const local=page.locator('img[alt^="새 사진 "]')
        await local.nth(count-1).waitFor()
        assert.equal(await local.count(),count)
        assert.ok(await local.evaluateAll(images=>images.every(img=>img.src.startsWith('blob:'))))
        assert.deepEqual(await changes(),[],'adding photos only creates local previews')
    }
    const submit=async()=>{
        await click('저장하고 함께 보기')
        await page.locator('#line').waitFor({state:'hidden'})
    }
    const saveReview=async()=>{
        await submit()
        await page.getByText('소담 후기 저장 중',{exact:true}).waitFor({state:'hidden'})
        await home.locator('img').first().waitFor()
        await home.click()
        await page.locator('dialog article').getByText('사진 순서 확인',{exact:true}).waitFor()
        await hero.waitFor()
    }
    const openOrder=async()=>{
        if(!await button('관리 닫기').count()) await click('사진 관리')
        await click('사진 순서 변경')
        await edit.waitFor()
        await rail.waitFor()
    }
    const saveOrder=async()=>{
        await click('순서 저장',edit)
        await edit.waitFor({state:'hidden'})
        await hero.waitFor()
    }
    const reopen=async expected=>{
        await click('닫기')
        await hero.waitFor({state:'hidden'})
        await home.locator('img').first().waitFor()
        assert.equal((await ids(home))[0],expected[0])
        await home.click()
        await hero.waitFor()
        assert.deepEqual(await ids(hero),expected)
    }

    const cdp=isWebKit ? null : await page.context().newCDPSession(page)
    const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
    const center=async i=>{
        const box=await tile(i).boundingBox()
        return {x:box.x+box.width/2,y:box.y+box.height/2}
    }
    const drag=async(from,to,mode='mouse')=>{
        const a=await center(from),b=await center(to)
        if(mode==='mouse'){
            await page.mouse.move(a.x,a.y)
            await page.mouse.down()
            await page.mouse.move(b.x,b.y,{steps:8})
            await page.mouse.up()
        }else{
            await touch('touchStart',a)
            if(mode!=='scroll') await rail.locator('[data-held]').waitFor({timeout:2500})
            await touch('touchMove',b)
            await touch(mode==='cancel'?'touchCancel':'touchEnd')
        }
        assert.equal(await rail.getAttribute('data-dragging'),null)
    }

    await begin()
    const initial=await attach(7)
    if(cdp){
        await drag(3,1,'scroll')
        assert.ok(await rail.evaluate(node=>node.scrollLeft>0),'short swipe must scroll')
        assert.deepEqual(await sources(),initial)
        await rail.evaluate(node=>{node.scrollLeft=0})
        await drag(0,2,'cancel')
        assert.deepEqual(await sources(),initial)
    }
    await drag(0,2,cdp?'hold':'mouse')
    assert.deepEqual(await sources(),[initial[1],initial[2],initial[0],...initial.slice(3)])
    await click('취소',preview)
    await preview.waitFor({state:'hidden'})
    assert.deepEqual(await changes(),[])
    console.log('PASS',cdp?'touch scroll, hold, cancel':'WebKit mouse drag','and discard before uploading')

    const [a,b,c,d]=await attach(4)
    await click('공유에 포함',preview)
    await drag(0,2,cdp?'hold':'mouse')
    assert.deepEqual(await sources(),[b,c,a,d])
    assert.equal(await tile(2).getAttribute('aria-current'),'true')
    assert.equal(await button('공유에 포함',preview).getAttribute('aria-pressed'),'true')
    await tile(2).press('Alt+ArrowLeft')
    assert.deepEqual(await sources(),[b,a,c,d])
    await tile(1).press('Alt+ArrowRight')
    assert.deepEqual(await sources(),[b,c,a,d])
    await click(front,preview)
    assert.deepEqual(await sources(),[b,a,c,d])
    await click(back,preview)
    assert.deepEqual(await sources(),[b,c,a,d])
    assert.equal(await tile(2).getAttribute('aria-label'),'3번째 사진, 공유에 포함')
    assert.deepEqual(await changes(),[])
    await finish(4)
    await saveReview()
    const log=await changes()
    assert.deepEqual(log.map(row=>row.action),['upload','upload','upload','upload','orderPhotos'])
    const uploaded=log.slice(0,4).map(row=>row.photoId)
    assert.equal(new Set(uploaded).size,4)
    assert.deepEqual(log.at(-1).photoId,uploaded)
    assert.deepEqual(await ids(hero),uploaded)
    console.log('PASS draft drag, Alt+arrows, buttons, selected photo, sharing and saved order')

    await openOrder()
    assert.deepEqual(await ids(rail),uploaded)
    await drag(0,2,cdp?'hold':'mouse')
    const moved=[uploaded[1],uploaded[2],uploaded[0],uploaded[3]]
    assert.deepEqual(await ids(rail),moved)
    await page.keyboard.press('Escape')
    await edit.waitFor({state:'hidden'})
    assert.deepEqual(await changes(),log)
    assert.deepEqual(await ids(hero),uploaded)
    await page.setViewportSize({width:1440,height:900})
    await openOrder()
    assert.deepEqual(await ids(rail),uploaded)
    await drag(0,2)
    assert.deepEqual(await ids(rail),moved)
    await saveOrder()
    assert.deepEqual(await ids(hero),moved)
    await reopen(moved)
    const after=await changes()
    assert.deepEqual(after.slice(log.length).map(row=>row.action),['orderPhotos'])
    assert.deepEqual(after.at(-1).photoId,moved)
    await click('내 후기 수정')
    const shared=page.locator('button').filter({has:page.getByRole('img',{name:'공유에 포함'})})
    await shared.waitFor()
    assert.deepEqual(await ids(shared),[uploaded[2]])
    console.log('PASS existing order cancel, drag, save, thumbnail, reopen and same shared ID')

    await page.setViewportSize({width:360,height:740})
    await begin('&orderConflict=1')
    await attach(3)
    await drag(0,1)
    await finish(3)
    await submit()
    const retry=button('이어서 수정')
    await retry.waitFor()
    assert.equal(await button('다시 저장').count(),0)
    const failed=await changes()
    assert.deepEqual(failed.map(row=>row.action),['upload','upload','upload','orderPhotos'])
    await retry.click()
    await retry.waitFor({state:'hidden'})
    await page.locator('#line').waitFor()
    assert.equal(await page.locator('#line').inputValue(),'사진 순서 확인')
    assert.equal(await page.locator('img[alt^="내 사진 "]').count(),3)
    await saveReview()
    const retried=await changes()
    assert.deepEqual(retried.slice(failed.length).map(row=>row.action),['orderPhotos'])
    assert.deepEqual(retried.at(-1).photoId,failed.at(-1).photoId)
    assert.equal(retried.at(-1).version,failed.at(-1).version+1)
    assert.deepEqual(await ids(hero),retried.at(-1).photoId)
    console.log('PASS version conflict, explicit retry with refreshed version, no duplicate uploads')

    await begin()
    await attach(4)
    await click('대표 사진으로 설정',preview)
    await drag(0,2)
    assert.equal(await button('대표 사진',preview).getAttribute('aria-pressed'),'true')
    await finish(4)
    await saveReview()
    const covered=await changes()
    assert.deepEqual(covered.map(row=>row.action),['upload','upload','upload','upload','orderPhotos','setCover'])
    const [one,two,cover,four]=covered.slice(0,4).map(row=>row.photoId)
    assert.equal(covered.at(-1).photoId,cover)
    await openOrder()
    assert.deepEqual(await ids(rail),[cover,one,two,four])
    await tile(0).click()
    assert.ok(await button(front,edit).isDisabled() && await button(back,edit).isDisabled())
    await tile(0).press('Alt+ArrowRight')
    await drag(0,2)
    assert.deepEqual(await ids(rail),[cover,one,two,four])
    await drag(2,0)
    assert.deepEqual(await ids(rail),[cover,two,one,four])
    await saveOrder()
    await reopen([cover,two,one,four])
    assert.deepEqual((await changes()).slice(covered.length).map(row=>row.action),['orderPhotos'])
    await open('photo')
    await button('후기 남기기').waitFor()
    assert.equal(await button('사진 순서 변경').count(),0)
    assert.deepEqual(errors,[])
    console.log('PASS explicit cover held first, other photos movable, hidden partner photo excluded')
} finally {
    await browser.close()
}
