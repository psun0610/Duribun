import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'

const port=process.env.PORT||3385
const origin='http://127.0.0.1:'+port
const capture=process.argv.includes('--capture')
const selected=process.argv.includes('--webkit')?[webkit]:process.argv.includes('--edge')?[chromium]:[chromium,webkit]
for(const engine of selected){
    const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{})
    try{
        const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
        const failures=[]
        page.on('pageerror',e=>failures.push(e.message))
        page.setDefaultTimeout(12500)
        await page.route('**/api/pair-books?*',r=>r.fulfill({json:{ok:true,revision:0,pages:[],photo:null,frameId:null,album:[],letter:null}}))
        const button=name=>page.getByRole('button',{name,exact:true})
        const shot=async key=>{
            await page.waitForFunction(()=>getComputedStyle(document.querySelector('.twinFloor')).position==='relative'&&
                getComputedStyle(document.querySelector('.twinBuddy')).position==='absolute')
            if(capture)await page.screenshot({path:'../pair-room-'+engine.name()+'-'+key+'.png'})
        }
        const view=async (width=390,species='cat',reduced=false)=>{
            await page.setViewportSize({width,height:width===360?640:width<720?844:950})
            await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
            for(let attempt=0;attempt<3;attempt++){
                try{
                    await page.goto(origin+'/dev/v2-qa?screen=care&room=1&species='+species,{timeout:90000,waitUntil:'domcontentloaded'})
                    break
                }catch(error){
                    if(attempt===2||!String(error).includes('interrupted by another navigation'))throw error
                    await page.waitForTimeout(1000)
                }
            }
            await button('공 던지기').waitFor({timeout:45000})
            await page.waitForTimeout(280)
        }
        for(const [index,width] of [360,390,768,1024,1440,1920].entries()){
            const species=['hamster','cat','mochi','bear','dog','cat'][index]
            await view(width,species,index===0)
            const pets=page.locator('.twinBuddy')
            assert.equal(await pets.count(),2)
            assert.equal(await pets.first().locator('[data-species]').first().getAttribute('data-species'),species)
            const stage=await page.locator('.twinFloor').boundingBox(),pet=await pets.first().boundingBox()
            assert.ok(Math.abs(pet.width/stage.width-.23)<.005)
            for(const label of ['산책 나가기','액자 사진 선택','불 끄기','공 던지기','쿠키 주기','돌봄 기록']){
                const box=await button(label).boundingBox()
                assert.ok(box&&box.x>=0&&box.x+box.width<=width+1&&box.y>=0,label)
            }
            await shot(width)
        }
        await view()
        const first=page.locator('.twinBuddy[data-mine=true]')
        await first.tap()
        await first.locator('[data-buddy=happy]').waitFor()
        assert.equal(await page.locator('[data-meet]').count(),0)
        await page.locator('.twinBuddy[data-mine=false]').tap()
        await page.locator('[data-meet]').first().waitFor()
        await page.waitForTimeout(2250)
        const b=await first.boundingBox()
        await page.mouse.move(b.x+b.width*.5,b.y+b.height*.5)
        await page.mouse.down()
        await page.locator('[data-buddy="rub"]').first().waitFor()
        await page.waitForTimeout(450)
        await page.mouse.up()
        await page.locator('[data-buddy="rub"]').first().waitFor({state:'hidden'})
        await button('쿠키 주기').tap()
        await page.locator('[data-buddy="eat"]').first().waitFor()
        await page.waitForTimeout(2680)
        await button('불 끄기').tap()
        await page.locator('[data-buddy=sleep]').first().waitFor()
        await button('불 켜기').tap()
        await page.locator('[data-buddy=sleep]').first().waitFor({state:'hidden'})
        await button('공 던지기').tap()
        await page.locator('[data-combo="1"]').first().waitFor()
        await shot('ball')
        await button('그만하기').tap()
        await button('산책 나가기').tap()
        await page.locator('.doorScene').waitFor()
        await page.locator('.duriRiver').waitFor()
        await button('노을 보기').tap()
        await shot('picnic')
        await button('방으로 돌아가기').tap()
        await page.locator('.doorScene[data-phase=homeward] [data-buddy=walk]').first().waitFor()
        await button('산책 나가기').waitFor()
        await button('산책 나가기').tap()
        await button('방으로 돌아가기').waitFor()
        await page.goBack()
        await page.locator('.doorScene[data-phase=homeward] [data-buddy=walk]').first().waitFor()
        await button('산책 나가기').waitFor()
        await page.emulateMedia({reducedMotion:'reduce'})
        await button('산책 나가기').tap()
        await button('방으로 돌아가기').waitFor()
        await page.goBack()
        await button('산책 나가기').waitFor()
        assert.deepEqual(failures,[])
        console.log('PASS',engine.name(),process.argv.includes('--interaction')?'390':'360/390/768/1024/1440/1920','pets, touch, cookie, lights, heading, walk')
    }finally{await browser.close()}
}
