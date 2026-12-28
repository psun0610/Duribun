import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

// Keep the real virtual list, sorting and location queue. Hold only synthetic
// location responses until the placeholder and return trips have been checked.
const wk=process.argv.includes('--webkit')
const browser=await (wk ? webkit.launch() : chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'}))
let gate
try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(25000)
    const errors=[],fetched=[]
    page.on('pageerror',e=>errors.push(e.message))
    const rows=Array.from({length:200},(_,i)=>({
        id:String(i),kind:'visited',version:1,live:'loading',name:'카카오맵 장소',address:'미상',region:'미상',
        category:'restaurant',date:'2025-03-17',recordedAt:new Date(Date.UTC(2025,2,17,1,0,-i)).toISOString(),
        average:i<3 ? 5-i/2 : i===120 ? 1 : 3,myRating:4,partnerRating:4,myRated:true,partnerRated:true,
        thumbnail:'perf-'+i,
    }))
    const resolve=id=>({...rows[Number(id)],live:'found',name:'방문지 '+id,region:'서울 중구',address:'서울 중구',
        longitude:126.95+Number(id)*0.0001,latitude:37.56})
    await page.route('**/api/journal/places',async route=>{
        const {ids,kind,known}=route.request().postDataJSON()
        assert.equal(kind,'visited')
        const batch=ids ?? ['0','1','2'].filter(id=>!known.includes(id))
        assert.ok(batch.length<=20)
        fetched.push(...batch)
        if (ids && gate) await gate.promise
        const lines=ids ? [] : [{ok:true,items:rows,total:rows.length,hasMore:false,counts:{candidate:0}}]
        lines.push({ok:true,items:batch.map(resolve)},{ok:true})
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
    const pending=async item=>{
        await item.locator('[data-skeleton=place-name]').waitFor()
        assert.equal(await item.getAttribute('aria-busy'),'true')
        assert.match(await item.getAttribute('aria-label'),/장소 불러오는 중/)
        assert.doesNotMatch(await item.textContent(),/방문지|카카오맵 장소|미상|2025/)
        assert.ok(await item.locator('img').evaluateAll(images=>images.every(img=>getComputedStyle(img).opacity==='0')))
        for (const part of ['image','place-name','place-region','place-date']) {
            const box=await item.locator('[data-skeleton="'+part+'"]').boundingBox()
            assert.ok(box?.width>0 && box.height>0,'Missing skeleton: '+part)
        }
    }
    const ready=async (item,id)=>{
        await item.getByText('방문지 '+id,{exact:true}).waitFor()
        assert.notEqual(await item.getAttribute('aria-busy'),'true')
        assert.match(await item.textContent(),/중.*2025/)
        const image=item.locator('img[src$="photo=perf-'+id+'"]')
        await image.waitFor()
        await item.locator('[data-skeleton]').first().waitFor({state:'detached'})
        assert.equal(await image.evaluate(img=>getComputedStyle(img).opacity),'1')
    }
    await page.goto('http://127.0.0.1:'+Number(process.env.PORT || 3236)+'/dev/v2-qa?screen=perf-feed',
        {waitUntil:'commit',timeout:90000})
    await ready(row(home,1),0)
    await page.evaluate(()=>{
        window.stalePlace=false
        const inspect=()=>{
            for (const el of document.querySelectorAll('[data-footprints] [aria-posinset] button')) {
                if (/카카오맵 장소|미상/.test(el.textContent+' '+el.getAttribute('aria-label'))) window.stalePlace=true
            }
        }
        inspect()
        new MutationObserver(inspect).observe(document.body,{childList:true,subtree:true,characterData:true,
            attributes:true,attributeFilter:['aria-label']})
    })
    await page.waitForTimeout(500)
    const initial=fetched.length
    assert.ok(initial>=3 && initial<=12)
    hold()
    await page.keyboard.press('End')
    await pending(row(home,200))
    await page.keyboard.press('Home')
    await ready(row(home,1),0)
    await page.keyboard.press('End')
    await pending(row(home,200))
    release()
    await ready(row(home,200),199)
    const bottom=fetched.length
    assert.ok(bottom<40)
    await page.keyboard.press('Home')
    await ready(row(home,1),0)
    await page.keyboard.press('End')
    await ready(row(home,200),199)
    await page.waitForTimeout(500)
    assert.equal(fetched.length,bottom)
    assert.ok(await home.locator('[aria-posinset]').count()<25)

    // The lowest score is deliberately outside the first and last pages.
    hold()
    await button(home,'사진 보기').tap()
    await button(home,'전체 발자국 정렬, 최신순').tap()
    await button(page,'별점 낮은 순').tap()
    await button(home,'전체 발자국 정렬, 별점 낮은 순').waitFor()
    await row(home,1).scrollIntoViewIfNeeded()
    await pending(row(home,1))
    release()
    await ready(row(home,1),120)
    assert.ok(fetched.length<80)
    hold()
    await button(page.getByRole('navigation'),'지도').tap()
    await map.locator('[data-virtual-list]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
    // Use the middle of the viewport. Overscan rows at the edges may unmount
    // when the virtual list replaces its height estimates with measurements.
    const index=rows.length/2
    await row(map,index).scrollIntoViewIfNeeded()
    await pending(row(map,index))
    release()
    await map.getByText('위치를 확인하고 있어요.',{exact:true}).waitFor({state:'hidden'})
    await row(map,index).scrollIntoViewIfNeeded()
    await ready(row(map,index),index-1)
    await button(page.getByRole('navigation'),'홈').tap()
    await button(home,'전체 발자국 정렬, 별점 낮은 순').waitFor()
    await ready(row(home,1),120)
    assert.equal(new Set(fetched).size,rows.length)
    assert.equal(fetched.length,rows.length)
    assert.equal(await page.evaluate(()=>window.stalePlace),false)
    assert.deepEqual(errors,[])
    console.log('PASS',wk?'WebKit':'Edge','list, album, map, late response, sorting',{initial,bottom,total:fetched.length,repeated:0})
} finally {
    gate?.resolve()
    await browser.close()
}
