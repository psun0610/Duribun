import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const wk=process.argv.includes('--webkit')
const browser=await (wk ? webkit.launch() : chromium.launch({channel:'msedge'}))
const port=Number(process.env.PORT || 3236)
try {
    for (const width of wk ? [360,768] : [390,1440]) {
        const page=await browser.newPage({viewport:{width,height:844},isMobile:width<720,hasTouch:true})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        const images=[[60,180],[180,60],[90,90]]
        let tied=false
        await page.route('**/*',route=>{
            const url=new URL(route.request().url())
            if (url.origin!=='http://127.0.0.1:'+port) return route.abort()
            if (url.pathname==='/api/journal/places') {
                const items=[0,1,2,3,4].map(i=>({
                    id:String(i),kind:'visited',version:1,name:'검수 '+i,address:'',region:'서울',category:'restaurant',
                    date:'2026-01-01',myRated:true,partnerRated:true,myRating:5,partnerRating:5,
                    average:tied && i===1 ? 5 : 5-i*.5,thumbnail:i===4?null:'frame-'+i,
                }))
                const frame={ok:true,items,total:items.length,hasMore:false,counts:{candidate:0,visited:items.length}}
                return route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify(frame)+'\n{"ok":true}\n'})
            }
            if (url.pathname==='/push-icon.png' && url.searchParams.has('photo')) {
                const size=images[Number(url.searchParams.get('photo').at(-1))]
                if (!size) return route.fulfill({status:404})
                return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+size[0]+'" height="'+size[1]+'"><rect width="100%" height="100%" fill="#234"/></svg>'})
            }
            if(url.pathname.startsWith('/api/'))return route.fulfill({status:204})
            return route.continue()
        })
        const check = async buttons=>{
            const imgs = buttons.locator('img')
            await imgs.first().waitFor({timeout:35000})
            const count=await imgs.count()
            assert.ok(count>=2)
            for(const img of (await imgs.all()).slice(0,3)) {
                await img.evaluate(node=>node.scrollIntoView({block:'nearest',behavior:'instant'}))
                await img.evaluate(n=>n.decode())
                const frame=await img.evaluate(n=>{
                    const a=n.getBoundingClientRect(), b=n.parentElement.getBoundingClientRect(), s=getComputedStyle(n)
                    return {fit:s.objectFit,position:s.objectPosition,display:s.display,overflow:getComputedStyle(n.parentElement).overflow,
                        offset:Math.max(...['top','right','bottom','left'].map(k=>Math.abs(a[k]-b[k])))}
                })
                assert.equal(frame.fit,'cover')
                assert.equal(frame.position,'50% 50%')
                assert.equal(frame.display,'block')
                assert.equal(frame.overflow,'hidden')
                assert.ok(frame.offset<0.6,JSON.stringify(frame))
            }
        }
        for (tied of [false,true]) {
            await page.goto('http://127.0.0.1:'+port+'/dev/v2-qa?screen=perf-feed',{waitUntil:'domcontentloaded',timeout:90000})
            const shelf=page.getByRole('region',{name:'우리 랭킹'})
            await check(shelf.getByRole('button',{name:/검수/}))
            assert.equal(await shelf.count(),1,'expected one home ranking')
            await shelf.getByRole('button').first().click({timeout:10000})
            const rows=page.getByRole('button',{name:/검수/})
            await check(rows)
            await rows.locator('svg[data-art]').nth(1).waitFor({timeout:9000})
            if(tied) assert.ok(await rows.filter({hasText:'공동'}).count()>=2)
            assert.deepEqual(errors,[])
            console.log('checked',width,tied?'joint':'single')
            if (!tied) {
                await page.goBack()
                await shelf.waitFor({timeout:10000})
            }
        }
        console.log('PASS podium, solo, shared, lower, error and placeholder',width)
        await page.close()
    }
} finally { await browser.close() }
