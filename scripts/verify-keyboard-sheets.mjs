import {chromium, webkit} from 'playwright'
import assert from 'node:assert/strict'
import {chooseRegion} from './choose-option.mjs'

// Exercise both visual-only resizing (with pan) and a resized WebView.
// Synthetic viewport events are not a substitute for an OS keyboard.
const origin='http://127.0.0.1:'+Number(process.env.PORT||3897)
const engine=process.argv.includes('--webkit')?webkit:chromium
const browser=await engine.launch(engine===webkit?{}:{channel:'msedge'})
try {
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    p.setDefaultTimeout(10000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',r=>{
        const u=new URL(r.request().url())
        return u.origin===origin&&!u.pathname.startsWith('/api/')?r.continue():r.fulfill({status:204})
    })
    const open=async screen=>p.goto(origin+'/dev/v2-qa?screen='+screen,{timeout:45000})
    const button=name=>p.getByRole('button',{name,exact:true})
    const sheet=p.locator('dialog[open]').last()
    const field=name=>sheet.getByLabel(name,{exact:true})
    const settle=async()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))))
    const visual=async(height,top=0)=>{
        await p.evaluate(({height,top})=>{
            const vv=window.visualViewport
            for (const [key,value] of [['height',height],['offsetTop',top]]) {
                if (height===null) delete vv[key]
                else Object.defineProperty(vv,key,{value,configurable:true})
            }
            vv.dispatchEvent(new Event('resize'))
            vv.dispatchEvent(new Event('scroll'))
        },{height,top})
        await settle()
    }
    const verify=async(control,label)=>{
        const result=await control.evaluate(el=>{
            const host=el.closest('dialog'), bounds=host.getBoundingClientRect()
            const head=host.querySelector(':scope>header'), footer=host.querySelector('[data-sheet-actions]')
            const f=el.getBoundingClientRect()
            const view=window.visualViewport
            const top=Math.max(view.offsetTop,head.getBoundingClientRect().bottom)
            const bottom=Math.min(view.offsetTop+view.height,footer?.getBoundingClientRect().top??Infinity)
            return {field:[f.top,f.bottom],visible:[top,bottom],edge:bounds.bottom,viewport:view.offsetTop+view.height,
                fraction:bounds.height/view.height, focus:document.activeElement===el,overflow:host.scrollWidth-host.clientWidth}
        })
        const {field:[y,end], visible:[top,bottom]}=result
        assert.ok(result.fraction<=.905 && result.focus && result.overflow<=1 && result.edge<=result.viewport+1 &&
            y>=top-1 && end<=bottom+1,label+' '+JSON.stringify(result))
        return y
    }
    const check=async(label,el)=>{
        await el.waitFor({state:'visible'})
        await el.scrollIntoViewIfNeeded()
        await settle()
        await el.focus()
        await settle()
        assert.ok(await el.evaluate(node=>document.activeElement===node),label+' focus before keyboard')
        await visual(465)
        await verify(el,label+' overlay')
        await visual(365,54)
        await verify(el,label+' pan')
        await visual(295)
        await verify(el,label+' short')
        await visual(null)
        await p.setViewportSize({width:390,height:400})
        await settle()
        await verify(el,label+' resize')
        await p.setViewportSize({width:390,height:844})
        await el.blur()
        await settle()
        assert.equal(await sheet.getAttribute('data-keyboard'),null)
        console.log('PASS',engine.name(),label)
    }
    await open('add')
    await button('다녀온 곳 기록').click()
    await chooseRegion(p,'대구')
    await field('장소명').fill('중앙떡볶이')
    await check('name',field('장소명'))
    await button('주소 검색하기').click()
    await button('수정').click()
    await check('revise',field('장소명'))
    await button('취소').click()
    await button('주소 직접 입력').click()
    await check('address',field('주소'))
    await button('방문 정보 입력하기').click()
    await p.getByText('시간, 사진, 메모 추가').click()
    await check('extra memo',field('둘만의 메모'))
    await open('me')
    await button('내 프로필 수정').click()
    await check('profile',field('닉네임'))
    await open('xp200-cat')
    await button('커플 정보 보기').click()
    await button('커플 정보 수정').click()
    await check('couple',p.getByPlaceholder('커플 이름 입력'))
    await open('detail')
    await sheet.getByRole('button',{name:'장소 관리'}).first().click()
    await sheet.getByRole('button',{name:'방문 수정',exact:true}).first().click()
    await check('edit memo',field('메모'))
    await open('write')
    const text=sheet.locator('textarea')
    await check('review',text)
    await text.focus()
    await visual(350)
    await text.fill('함께 다녀온 날 '.repeat(28))
    await settle()
    await verify(text,'multiline')
    await visual(476)
    await verify(text,'multiline sticky')
    await visual(null)
    assert.deepEqual(errors,[])
    console.log('PASS',engine.name(),'long comment')
} finally {
    await browser.close()
}