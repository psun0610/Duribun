import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(process.env.PORT||3914)
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const cards=p.locator('[data-footprints=home] button[class*="dateCard"]')
const pause=()=>p.waitForTimeout(550)
const top=p.locator('dialog[open]').last()
await p.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==base)return route.abort()
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
    return route.continue()
})
try{
    await p.goto(base+'/dev/v2-qa?screen=journal',{timeout:90000,waitUntil:'domcontentloaded'})
    await cards.first().waitFor({timeout:50000})
    await p.evaluate(()=>document.fonts.ready)
    const measure=async label=>{
        await pause()
        const result=await cards.evaluateAll(rows=>rows.slice(0,4).map(card=>{
            const [media,caption]=card.children
            const meta=caption.lastElementChild
            if(card.children.length!==2 || !media.matches('[data-scene],[data-count]') ||
                !meta.querySelector('time') || !meta.querySelector('[data-day-places]')?.textContent || getComputedStyle(meta.querySelector('[data-day-places]')).textOverflow!=='ellipsis' ||
                meta.querySelectorAll('svg').length!==2) throw Error('Invalid date card hierarchy')
            const rect=el=>el.getBoundingClientRect()
            return [media.className.slice(0,24),rect(caption).top-rect(media).bottom,
                rect(meta).top-rect(caption.firstElementChild).bottom,
                rect(card).height,card.scrollWidth-card.clientWidth]
        }))
        console.log(label,JSON.stringify(result))
        assert.ok(result.length && result.every(([,gap,title,height,overflow])=>gap===8 && title===4 && height>0 && overflow<=1))
        return result
    }
    await measure('initial')
    for(const [i,title,line] of [[0,'집에 가기 아쉬워서 한 바퀴 더','다음에도 같이 걷자'],[1,'함께 걷다 만난 작은 가게에서 보낸 여유로운 오후의 추억','']]){
        await cards.nth(i).click()
        await top.getByRole('button',{name:'데이트 관리'}).click()
        await top.getByRole('button',{name:'하루 꾸미기'}).click()
        await top.getByLabel(/의 제목/).fill(title)
        await top.getByLabel(/의 한 줄/).fill(line)
        await top.getByRole('button',{name:'저장하기',exact:true}).click()
        await top.getByRole('button',{name:'데이트 관리'}).waitFor()
        await top.getByRole('button',{name:/^(뒤로|뒤로 가기|닫기)$/}).first().click()
        await p.locator('dialog[open]').first().waitFor({state:'hidden'})
    }
    for(const width of [320,390,768]){
        await p.setViewportSize({width,height:844})
        await cards.first().evaluate(n=>n.scrollIntoView({block:'center'}))
        const rows=await measure(width)
        assert.equal(await cards.first().locator('[class*=caption] > b').innerText(),'집에 가기 아쉬워서 한 바퀴 더')
        assert.equal(rows[1][2],4)
        if(process.env.VISIT_SHOTS)await cards.first().screenshot({path:process.env.VISIT_SHOTS+'/day-'+width+'.png'})
    }
    await p.goto(base+'/dev/v2-qa?screen=perf',{timeout:90000,waitUntil:'domcontentloaded'})
    const v=p.locator('[data-footprints=home] [data-virtual-list]').first()
    await v.waitFor({timeout:50000})
    await v.scrollIntoViewIfNeeded()
    await cards.first().evaluate(n=>n.scrollIntoView({block:'center'}))
    await pause()
    const first=await cards.first().textContent()
    console.log('virtual',await v.locator('[aria-setsize]').first().getAttribute('aria-setsize'))
    const start=await p.evaluate(()=>scrollY)
    await p.evaluate(()=>scrollTo(0,document.body.scrollHeight))
    await pause()
    const end=await p.evaluate(()=>scrollY)
    await p.evaluate(y=>scrollTo(0,y),start)
    await pause()
    const final=await p.evaluate(()=>scrollY)
    console.log({start,end,final})
    assert.ok(end>start && Math.abs(start-final)<2)
    assert.equal(await cards.first().textContent(),first)
    await measure('returned')
} catch(e){ console.log(await top.innerText({timeout:800}).catch(()=>''));throw e } finally{await browser.close()}
