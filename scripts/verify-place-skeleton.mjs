import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

// A delayed map pin must never hold a record label, thumbnail or date.
const wk=process.argv.includes('--webkit')
const browser=await (wk ? webkit.launch() : chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'}))
let gate
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(25000)
    const errors=[],fetched=[]
    page.on('pageerror',e=>errors.push(e.message))
    const rows=Array.from({length:200},(_,i)=>({
        id:String(i),kind:'visited',version:1,live:'loading',name:'방문지 '+i,address:'미상',region:'미상',providerId:'provider-'+i,
        category:'restaurant',date:'2025-03-17',recordedAt:new Date(Date.UTC(2025,2,17,1,0,-i)).toISOString(),
        average:i<3 ? 5-i/2 : i===120 ? 1 : 3,myRating:4,partnerRating:4,myRated:true,partnerRated:true,
        thumbnail:'perf-'+i,photos:[{id:String(i),path:'perf-'+i,mine:true}],
    }))
    const resolve=id=>({...rows[Number(id)],live:'found',liveName:'현재 지점 '+id,region:'서울 중구',address:'서울 중구',
        longitude:126.95+Number(id)*0.0001,latitude:37.56})
    await page.route('**/api/journal/places',async route=>{
        const {ids,kind}=route.request().postDataJSON()
        assert.equal(kind,'visited')
        const batch=ids ?? []
        assert.ok(batch.length<=20)
        fetched.push(...batch)
        if (ids && gate) await gate.promise
        const lines=ids ? [] : [{ok:true,items:rows,total:rows.length,hasMore:false,counts:{candidate:0}}]
        if (ids) lines.push({ok:true,items:batch.map(resolve)})
        lines.push({ok:true})
        await route.fulfill({contentType:'application/x-ndjson',body:lines.map(v=>JSON.stringify(v)+'\n').join('')})
    })
    const icon=await readFile(new URL('../public/push-icon.png',import.meta.url))
    await page.route('**/push-icon.png?photo=perf-*',r=>r.fulfill({contentType:'image/png',body:icon}))
    await page.route('**/api/tiles/**',r=>r.fulfill({status:204}))
    await page.route('https://**',r=>r.abort())
    const hold=()=>{ gate=Promise.withResolvers() }
    const release=()=>{ gate.resolve();gate=undefined }
    const home=page.locator('[data-footprints="home"]')
    const map=page.locator('[data-footprints="map"]')
    const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const row=(scope,index)=>scope.locator('[aria-posinset="'+index+'"] button').first()
    const ready=async (item,id)=>{
        await item.getByText('방문지 '+id,{exact:true}).waitFor()
        assert.notEqual(await item.getAttribute('aria-busy'),'true')
        assert.match(await item.textContent(),/2025/)
        const image=item.locator('img[src$="photo=perf-'+id+'"]')
        await item.scrollIntoViewIfNeeded()
        await image.waitFor()
        await item.locator('[data-skeleton]').first().waitFor({state:'detached'})
        assert.equal(await image.evaluate(img=>getComputedStyle(img).opacity),'1')
    }
    // Virtual row measurements can move the end while images decode on WebKit.
    const bottom=async()=>{
        for (let i=0;i<6;i++) {
            await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}))
            await page.waitForTimeout(110)
        }
    }
    hold()
    await page.goto('http://127.0.0.1:'+Number(process.env.PORT || 3912)+'/dev/v2-qa?screen=perf-feed',
        {waitUntil:'commit',timeout:90000})
    await button(home,'장소별').tap()
    await ready(row(home,1),0)
    await bottom()
    await ready(row(home,200),199)
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
    await ready(row(home,1),0)
    assert.deepEqual(fetched,['0'])
    release()
    await page.waitForTimeout(500)
    await ready(row(home,1),0)
    await button(home,'장소별 격자 보기').tap()
    await button(home,'장소별 정렬, 최신순').tap()
    await button(page,'별점 낮은 순').tap()
    await button(home,'장소별 정렬, 별점 낮은 순').waitFor()
    await ready(row(home,1),120)
    await button(home,'갤러리').tap()
    await button(home,'사진 정렬, 별점 낮은 순').waitFor()
    await button(page.getByRole('navigation'),'지도').tap()
    await map.getByText('전국 발자국',{exact:false}).first().waitFor()
    await map.locator('[data-virtual-list]').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
    await ready(row(map,1),0)
    await bottom()
    await ready(row(map,200),199)
    await page.waitForTimeout(500)
    assert.equal(await map.getByText('위치를 확인하고 있어요.',{exact:true}).isVisible(),false)
    await button(page.getByRole('navigation'),'홈').tap()
    await button(home,'장소별').tap()
    await ready(row(home,1),120)
    assert.deepEqual(fetched,['0'])
    assert.deepEqual(errors,[])
    console.log('PASS',wk?'WebKit':'Edge','200 records, delayed home pin, sort, album, nationwide and return',fetched)
} finally {
    gate?.resolve()
    await browser.close()
}
