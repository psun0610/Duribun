import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import sharp from 'sharp'

const origin='http://127.0.0.1:'+Number(process.env.PORT||3897)
const browser=process.argv.includes('--webkit')?await webkit.launch()
    : await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    const errs=[]
    page.setDefaultTimeout(12000)
    page.on('pageerror',error=>errs.push(error.message))
    await page.route('**/*', route=>{
        const url=new URL(route.request().url())
        if(url.origin!==origin) return route.abort()
        return url.pathname.startsWith('/api/')?route.fulfill({status:204}):route.continue()
    })
    await page.addInitScript(()=>{
        window.events=[]
        window.addEventListener('qa-photo',e=>window.events.push(e.detail.action))
    })
    const events=()=>page.evaluate(()=>window.events)
    const button=name=>page.getByRole('button',{name,exact:true}).last()
    const press=name=>button(name).click()
    const editor=page.getByRole('dialog',{name:'사진 추가 및 관리',exact:true})
    const manage=async()=>{
        await page.getByRole('group',{name:'장소 사진',exact:true}).waitFor()
        await press('장소 관리')
        await press('사진 관리')
        await editor.waitFor()
    }
    const change=async (from,to,cancel=false)=>{
        await editor.locator('[data-grid] button:not([aria-label*="상대 사진"])').first().click()
        const current=page.getByRole('dialog',{name:'사진 공개 범위 수정'})
        await current.waitFor()
        assert.equal(await button(from).getAttribute('aria-pressed'),'true')
        await press(to)
        await press(cancel?'취소':'목록에 적용')
        await current.waitFor({state:'hidden'})
    }
    const finish=async()=>{
        await press('변경 저장하기')
        await editor.waitFor({state:'hidden'})
    }
    const privacy='둘만 보기',allow='공유에 포함'
    const jpeg=await sharp({create:{width:68,height:68,channels:3,background:'#c5efe9'}}).jpeg().toBuffer()
    const attach=async()=>{
        await editor.locator('input[type=file]').setInputFiles({name:'local.jpg',buffer:jpeg,mimeType:'image/jpeg'})
        await page.getByRole('dialog',{name:'사진 미리보기'}).waitFor()
        assert.equal(await button(privacy).getAttribute('aria-pressed'),'true')
        await press(allow)
        await press('1장 추가')
        await page.getByRole('dialog',{name:'사진 미리보기'}).waitFor({state:'hidden'})
        await editor.locator('[data-grid] button').nth(2).waitFor()
    }
    await page.goto(origin+'/dev/v2-qa?screen=compare',{timeout:65000})
    await manage()
    assert.equal(await editor.locator('[data-grid] button:not([aria-label*="상대 사진"])').count(),1)
    await change(privacy,allow,true)
    await button('완료').waitFor()
    await change(privacy,allow)
    await finish()
    await manage()
    await change(allow,privacy)
    await finish()
    await manage()
    await change(privacy,allow,true)
    await attach()
    assert.deepEqual(await events(),[])
    page.once('dialog',d=>d.accept())
    await page.keyboard.press('Escape')
    await editor.waitFor({state:'hidden'})
    assert.deepEqual(await events(),[])
    await manage()
    await attach()
    await finish()
    assert.deepEqual((await events()).filter(a=>a==='upload'),['upload'])
    await manage()
    assert.equal(await editor.locator('[data-grid] button[aria-label*="공유에 포함"]').count(),1)
    assert.equal(await editor.locator('[data-grid] button[aria-label*="둘만 보기"]').count(),1)
    await press('완료')
    await button('사진 크게 보기 3장').waitFor()
    await page.getByText('창가에 오래 앉아 있고 싶었어.').last().waitFor()
    assert.deepEqual(errs,[])
    console.log('PASS detail photo settings: own photos only, withdrawal, cancel, local preview, explicit save, no review mutation')
} finally {await browser.close()}
