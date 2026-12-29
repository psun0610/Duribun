import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {chooseRegion} from './choose-option.mjs'

const origin='http://127.0.0.1:'+(process.env.PORT||3914)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
async function check(kind,width,crossRegion=false) {
    const p=await browser.newPage({viewport:{width,height:width===320?640:844},isMobile:width<720,hasTouch:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(15000)
    await p.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!==origin || url.pathname.startsWith('/api/'))return route.fulfill({status:204})
        return route.continue()
    })
    await p.addInitScript(()=>{
        window.lookups=[]
        window.registrations=[]
        addEventListener('qa-search',e=>window.lookups.push(e.detail))
        addEventListener('qa-place-saved',e=>window.registrations.push(e.detail))
    })
    const sheet=p.locator('dialog[open]').last()
    const button=name=>sheet.getByRole('button',{name,exact:true})
    const stage=n=>sheet.locator('[role="progressbar"][aria-valuenow="'+n+'"]').waitFor()
    const search=sheet.getByLabel('검색어',{exact:true})
    const hit=name=>sheet.getByRole('region',{name:'장소 검색 결과'}).getByText(name,{exact:true})
    const queries=()=>p.evaluate(()=>window.lookups)
    const visited=kind==='visited'
    const submit=button(visited?'기록 저장':'데이트 후보 추가')
    try{
        await p.goto(origin+'/dev/v2-qa?screen=add&freeSearch=1',{timeout:90000,waitUntil:'domcontentloaded'})
        await button(visited?'다녀온 곳 기록':'데이트 후보 추가').click({timeout:45000})
        await stage(1)
        await chooseRegion(p,'경기')
        await sheet.getByLabel('장소명',{exact:true}).fill('힙포')
        assert.deepEqual(await queries(),[])
        await button('주소 검색하기').tap()
        await stage(2)
        await hit('힙포 본점').waitFor()
        assert.equal(await search.inputValue(),'경기 힙포')
        assert.deepEqual(await queries(),['경기 힙포'])
        if(crossRegion){
            await search.fill('대구 골목 식당')
            assert.equal(await hit('힙포 본점').count(),0)
            await button('검색').tap()
            await hit('골목 식당').tap()
            await button('취소').tap()
            await stage(2)
            assert.ok((await button('수정').innerText()).includes('경기 힙포'))
            assert.deepEqual(await queries(),['경기 힙포','대구 골목 식당'])
            await hit('골목 식당').tap()
            await button('지역 변경').tap()
            await stage(3)
            await submit.tap()
            await p.waitForFunction(()=>window.registrations.length>0)
            assert.deepEqual(await p.evaluate(()=>window.registrations),[{
                kind,userPlaceName:'힙포',userRegionCode:'대구',providerId:'101',query:'대구 골목 식당',
            }])
            assert.deepEqual(errors,[])
            console.log('PASS',width,'cancel region change, confirm and save')
            return
        }
        await search.fill('광명 힙포')
        assert.deepEqual(await queries(),['경기 힙포'])
        assert.ok(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        await button('검색').tap()
        await hit('힙포 광명점').tap()
        await stage(3)
        assert.equal((await button('장소명 수정').locator('b').innerText()).trim(),'힙포')
        const requested=['경기 힙포','광명 힙포']
        if(!visited){
            await button('변경').tap()
            await stage(2)
            assert.equal(await search.inputValue(),'광명 힙포')
            await search.fill('힙포')
            await search.press('Enter')
            requested.push('힙포')
            await hit('힙포 역앞점').tap()
            await stage(3)
        }
        assert.deepEqual(await queries(),requested)
        await submit.tap()
        await p.waitForFunction(()=>window.registrations.length>0)
        const saved=await p.evaluate(()=>window.registrations)
        assert.deepEqual(saved,[{kind,userPlaceName:'힙포',userRegionCode:'경기',providerId:visited?'881':'882',query:requested.at(-1)}])
        assert.deepEqual(errors,[])
        console.log('PASS',width,requested,saved)
    }catch(error){
        console.error(p.url(),await queries(),await sheet.count()?await sheet.innerText():'no dialog',errors)
        throw error
    }finally{await p.close()}
}
try{
    await check('visited',320)
    await check('candidate',390)
    await check('visited',768,true)
}finally{await browser.close()}
