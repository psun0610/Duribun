import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium,webkit} from 'playwright'

const origin='http://127.0.0.1:'+(process.env.PORT||3914)
const shots=process.env.VISIT_SHOTS
if(shots)await mkdir(shots,{recursive:true})
const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===chromium?{channel:process.env.BROWSER_CHANNEL||'msedge'}:{})
async function check(width) {
    const p=await browser.newPage({viewport:{width,height:844},isMobile:width<720,hasTouch:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(12000)
    await p.route('**/*',route=>{
        const url=new URL(route.request().url())
        if(url.origin!==origin)return route.abort()
        if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
        return route.continue()
    })
    const top=p.locator('dialog[open]').last()
    const btn=(name,target=p)=>target.getByRole('button',{name,exact:true})
    const wait=()=>p.waitForTimeout(450)
    const crumb=async label=>{
        await top.waitFor()
        await wait()
        const path=await top.getAttribute('data-page-path')
        assert.ok(path,label+' missing page path')
        const url=new URL(p.url())
        assert.equal('/app/journal/'+url.searchParams.get('page'),path,label+' route mismatch '+url.href+' / '+path)
        const box=await top.boundingBox()
        assert.ok(Math.abs(box.y)<1 && Math.abs(box.x)<1 && Math.abs(box.height-844)<1 && Math.abs(box.width-width)<1,JSON.stringify(box))
        assert.ok(await top.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        if(shots)await p.screenshot({path:shots+'/route-'+label+'-'+width+'.png'})
        console.log(width,label,path)
        return p.url()
    }
    const back=async (url,root=false)=>{
        await p.goBack()
        await p.waitForFunction(expected=>{
            const layers=document.querySelectorAll('dialog[open]')
            const current=layers[layers.length-1]
            return location.href===expected && !document.querySelector('dialog[data-closing]') &&
                (!current || current.dataset.pagePath==='/app/journal/'+new URL(expected).searchParams.get('page'))
        },url,{timeout:4000})
        assert.equal(p.url(),url)
        if(root)assert.equal(await p.locator('dialog[open]').count(),0)
        else await crumb('returned')
    }
    try{
        if(process.argv.includes('--direct')){
            await p.goto(origin+'/dev/v2-qa?screen=journal',{waitUntil:'domcontentloaded',timeout:90000})
            await p.locator('[data-footprints=home] [class*="dateCard"]').first().waitFor({timeout:50000})
            const date=await p.evaluate(()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()))
            const failed=[]
            for(const route of ['day/'+date,'place/0/write','monthly']){
                const url=origin+'/dev/v2-qa?screen=journal&page='+encodeURIComponent(route)
                for(const mode of ['direct','reload']){
                    if(mode==='direct')await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
                    else await p.reload({waitUntil:'domcontentloaded',timeout:90000})
                    try{
                        await p.locator('dialog[open][data-page-path="/app/journal/'+route+'"]').waitFor({timeout:15000})
                        if(route.endsWith('/write'))await top.locator('textarea').first().waitFor()
                        await crumb(mode)
                        assert.equal(new URL(p.url()).searchParams.get('page'),route)
                    }catch(e){
                        console.error('FAIL',mode,route,p.url(),await top.count()?await top.getAttribute('data-page-path'):null,e.message)
                        failed.push([mode,route])
                    }
                }
            }
            assert.deepEqual(failed,[])
            assert.deepEqual(errors,[])
            return
        }
        await p.goto(origin+'/dev/v2-qa?screen=journal',{waitUntil:'domcontentloaded',timeout:90000})
        const first=p.locator('[data-footprints=home] [class*="dateCard"]').first()
        await first.waitFor({timeout:50000})
        await first.scrollIntoViewIfNeeded()
        await wait()
        const root=p.url()
        const y=await p.evaluate(()=>scrollY)
        await first.tap()
        const day=await crumb('day')
        assert.notEqual(day,root)
        await top.locator('button[class*="stop"]').first().tap()
        await btn('내 후기 수정').waitFor()
        const place=await crumb('place')
        assert.notEqual(place,day)
        await btn('내 후기 수정').tap()
        await top.locator('textarea').first().waitFor()
        const writer=await crumb('writer')
        assert.notEqual(writer,place)
        await back(place)
        await btn('내 후기 수정').waitFor()
        await back(day)
        await top.locator('button[class*="stop"]').first().waitFor()
        await back(root,true)
        assert.ok(Math.abs(await p.evaluate(()=>scrollY)-y)<2,'home scroll position')
        for(const [name,label] of [['월간 리포트','month'],['우리 취향','taste']]){
            await btn(name).tap()
            assert.notEqual(await crumb(label),root)
            await back(root,true)
        }
        await btn('장소 추가').tap()
        await btn('다녀온 곳 기록',top).waitFor()
        await wait()
        assert.equal(await top.getAttribute('data-page-path'),null)
        const chooser=p.url()
        await btn('다녀온 곳 기록',top).tap()
        await top.locator('input').first().waitFor()
        assert.notEqual(await crumb('register'),chooser)
        await p.goBack()
        await wait()
        assert.equal(p.url(),chooser)
        await btn('다녀온 곳 기록',top).waitFor()
        await back(root,true)
        assert.deepEqual(errors,[])
        console.log('PASS',width)
    }catch(error){
        console.error(p.url(),await p.evaluate(()=>[history.state?.journalDialog,Array.from(document.querySelectorAll('dialog[open]'),el=>[el.dataset.pagePath,el.querySelector('h2')?.textContent])]),errors)
        throw error
    }finally{await p.close()}
}
try{for(const width of (process.env.WIDTH?[Number(process.env.WIDTH)]:[390,320,768]))await check(width)}
finally{await browser.close()}
