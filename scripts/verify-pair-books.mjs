import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {randomUUID} from 'node:crypto'

const port=process.env.PORT || '3385'
const url='http://127.0.0.1:'+port+'/dev/v2-qa?screen=care&room=1'
const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
page.setDefaultTimeout(20000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const state={ok:true,revision:0,pages:[],album:[],photo:null,frameId:null,letter:null}
const entries=new Map()
const png=await page.screenshot({type:'png'})
let reject=false
await page.route('**/api/pair-books?*',async r=>{
    const req=r.request(),params=new URL(req.url()).searchParams
    if(req.method()==='GET'){
        if(params.get('op')==='photo')return r.fulfill({body:png,contentType:'image/png'})
        if(params.get('op')==='page')return r.fulfill({json:{ok:true,entry:entries.get(params.get('id'))}})
        return r.fulfill({json:state})
    }
    if(reject){reject=false;return r.fulfill({status:503,json:{ok:false}})}
    if(req.headers()['content-type'].includes('multipart')){
        const body=new Response(req.postDataBuffer(),{headers:{'content-type':req.headers()['content-type']}})
        const data=JSON.parse((await body.formData()).get('input'))
        state.photo=state.frameId=data.id
        state.album.unshift({...data.entry,photo:data.id})
    } else {
        const {op,id,entry,photo}=req.postDataJSON()
        if(op==='diary') {
            entries.set(id,entry)
            state.pages.push({id,date:'2026-12-28',owner:0})
        }else if(op==='frame'){
            state.frameId=id
            state.photo=photo
        }else if(op==='letter'){
            state.letter={from:0,lines:entry,read:false,id}
        }else if(op==='open')state.letter.read=true
    }
    state.revision++
    return r.fulfill({json:{ok:true}})
})
const button=name=>page.getByRole('button',{name,exact:typeof name==='string'})
const click=async name=>button(name).first().click()
const turn=async()=>{await click('펼치기');await page.locator('.picturePage').first().waitFor()}
const choose=async()=>page.locator('input[type=file]').last().setInputFiles({name:'sample.png',buffer:png,mimeType:'image/png'})
async function inspect(width){
    await page.setViewportSize({width,height:width>=768?960:width<=360?640:844})
    await page.waitForTimeout(80)
    const bounds=await page.locator('dialog[open]').last().boundingBox()
    assert.ok(bounds&&bounds.x>=-.5&&bounds.width+bounds.x<=width+1,'dialog bounds at '+width)
}
try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:110000})
    await button(/일기장 열기/).waitFor({timeout:60000})
    await click(/일기장 열기/)
    await turn()
    const field=page.getByRole('textbox',{name:'일기 내용'})
    await field.fill('둘이 그린 하늘 🌳\n오늘은 눈이 내려')
    await click('눈')
    await page.locator('canvas[aria-label="그림 그리기"]').first().click()
    await click('실행 취소')
    await click('다시 실행')
    for(const width of [360,390,768,1024,1440,1920]) await inspect(width)
    await inspect(390)
    await page.locator('.bookTabs button').nth(1).click()
    assert.equal(await field.count(),0)
    await page.locator('.bookTabs button').first().click()
    await turn()
    assert.match(await field.inputValue(),/둘이/)
    await page.locator('.bookMark').click()
    assert.equal(state.pages.length,0)
    await click(/일기장 열기/)
    await turn()
    assert.match(await field.inputValue(),/둘이/)
    reject=true
    await click('일기 남기기')
    await page.locator('dialog [role=alert]').waitFor()
    assert.match(await field.inputValue(),/둘이/)
    await click('일기 남기기')
    await button('새 일기 쓰기').waitFor()
    assert.equal(state.pages.length,1)
    const note=entries.get(state.pages[0].id)
    assert.equal(note.sky,3)
    assert.equal(note.lines.length,1)
    await page.locator('.bookMark').click()
    await click('액자 사진 선택')
    await choose()
    await button('액자에 걸기').waitFor()
    assert.equal(await page.locator('.rimList button').count(),8)
    for(const width of [360,390,768,1024,1440,1920]) await inspect(width)
    await inspect(390)
    await page.locator('dialog[open] button[aria-label=닫기]').last().click()
    assert.equal(state.album.length,0)
    await click('액자 사진 선택')
    await choose()
    await click('발바닥')
    await page.getByRole('slider',{name:'사진 확대'}).press('ArrowRight')
    await click('액자에 걸기')
    await page.locator('.fixedPrint img').waitFor()
    assert.equal(state.album[0].frame,7)
    assert.ok(state.album[0].scale>1)
    await page.reload({waitUntil:'domcontentloaded',timeout:90000})
    await page.locator('.fixedPrint img').waitFor({timeout:90000})
    await click('액자 사진 선택')
    await click('사진 내리기')
    await page.locator('dialog[open]').waitFor({state:'hidden'})
    assert.equal(state.photo,null)
    assert.equal(state.album.length,1)
    state.letter={id:randomUUID(),read:false,from:1,lines:[[[100,60,0]]]}
    await page.reload({waitUntil:'domcontentloaded',timeout:90000})
    await button('산책 나가기').waitFor({timeout:60000})
    await click('산책 나가기')
    await click('하늘 편지 열기')
    await click('답장 그리기')
    await page.locator('.sky .ink').first().click()
    await click(/에게 남기기/)
    await button('다시 쓰기').waitFor()
    assert.equal(state.letter.from,0)
    assert.deepEqual(errors,[])
    console.log('PASS',engine.name(),'diary drafts, retry, bookmarks, eight frames, reload, remove, letter reply, six widths (mock API)')
} catch(e) {
    console.error(errors,page.url(),(await page.locator('body').innerText()).slice(0,250))
    if(process.env.PAIR_PROOF)await page.screenshot({path:process.env.PAIR_PROOF})
    throw e
} finally { await browser.close() }
