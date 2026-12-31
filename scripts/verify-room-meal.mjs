import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge'})
try{
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
page.setDefaultTimeout(5000)
await page.clock.setFixedTime(new Date('2026-12-31T02:00:00Z'))
await page.addInitScript(()=>{
 const channel=new MessageChannel()
 window.__duribunSnack={port:channel.port1,hello:'duribun-snack-v1:ready:'+crypto.randomUUID()}
})
await page.route('**/api/pair-books?*',r=>r.fulfill({json:{ok:true,revision:0,pages:[],photo:null,frameId:null,album:[],letter:null}}))
await page.goto('http://127.0.0.1:'+(process.env.PORT||3915)+'/dev/v2-qa?screen=care&room=1&species=cat',{waitUntil:'domcontentloaded',timeout:45000})
const cookie=page.locator('.twinCookie')
await cookie.waitFor({timeout:20000})
const center=async sel=>{const b=await page.locator(sel).boundingBox();return [b.x+b.width/2,b.y+b.height/2]}
const tray=await center('.twinCookie')
const pet=await center('.twinBuddy[data-mine=true]')
await page.mouse.move(...tray)
await page.mouse.down()
await page.mouse.move(pet[0]+18,pet[1],{steps:6})
await page.evaluate(()=>{
 window.coords=[]
 const obs=new MutationObserver(()=>{
 const b=document.querySelector('.twinBite,.twinCookie')?.getBoundingClientRect()
 if(b&&window.coords.length<15)window.coords.push([b.x+b.width/2,b.y+b.height/2])
 })
 obs.observe(document.querySelector('.twinScene'),{childList:true,subtree:true,attributes:true})
})
await page.mouse.up()
await page.locator('[data-mouth-food=cookie]').waitFor({state:'attached'})
const coords=await page.evaluate(()=>window.coords)
assert(Math.hypot(coords[0][0]-pet[0]-18,coords[0][1]-pet[1])<3)
assert(coords.length&&coords.every(([x,y])=>Math.hypot(x-tray[0],y-tray[1])>50))
const offer=page.locator('.twinTreat')
await offer.waitFor()
assert.match(await offer.getAttribute('aria-label'),/도넛/)
assert.deepEqual(await center('.twinTreat'),tray)
await offer.locator('span').tap()
await page.getByText('나중에',{exact:true}).tap()
await offer.tap()
await page.getByText('나중에',{exact:true}).waitFor()
console.log('both triggers OK')
}finally{await browser.close()}