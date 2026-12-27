// Start the development server first. Optional --preview writes a four-screen PNG.
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const origin = 'http://127.0.0.1:' + (process.env.PORT || '3210')
const screens = ['home', 'map', 'empty', 'wish', 'me', 'locked', 'deleting', 'detail', 'compare', 'write', 'waiting', 'add', 'error']
const routes = {
    login: '/login',
    invite: '/couple/qa?screen=onboarding-wait',
    ...Object.fromEntries(screens.map(name => [name, '/dev/v2-qa?screen=' + name])),
}
const featured = ['login', 'home', 'wish', 'compare']
const expected = {
    login: '둘만의 데이트 지도', invite: '연결을 기다리고 있어요', home: '전체 발자국', map: '전국 발자국', empty: '아직 발자국',
    wish: '데이트 뽑기', me: '산책단', locked: '연결 끊기를 신청', deleting: '기록을 지우고',
    detail: '후기 남기기', compare: '둘의 평균', write: '항목별 별점',
    waiting: '후기 대기 중', add: '어디에 남길까요', error: '연결 상태를 확인',
}
const shots = new Map()
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const failures = []
try {
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
        const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: width <= 390 ? 2 : 1, isMobile: width <= 768, hasTouch: width <= 768 })
        for (const [name, path] of Object.entries(routes)) {
            const page = await context.newPage()
            page.on('pageerror', err => failures.push(page.url() + ' ' + err.message))
            const response = await page.goto(origin + path, { waitUntil: 'load' })
            await page.waitForFunction(label => document.body.innerText.includes(label), expected[name])
            await page.evaluate(() => document.fonts.ready)
            if (name==='home'||name==='map') await page.waitForLoadState('networkidle',{timeout:5500}).catch(()=>{})
            if(process.argv.includes('--capture')) await page.screenshot({path:'../ux12-after/'+width+'-'+name+'.png',
                animations:'disabled',style:'nextjs-portal{display:none!important}'})
            const { text, overflow, broken } = await page.evaluate(() => ({
                text: document.body.innerText.trim().replace(/\s+/g, ' '),
                overflow: Math.max(document.documentElement.scrollWidth - innerWidth,...Array.from(document.querySelectorAll('dialog[open]'),d=>d.scrollWidth-d.clientWidth)),
                broken: [...document.images].filter(img => img.complete && !img.naturalWidth).length,
            }))
            console.log(width, name, response.status(), overflow, broken, text.slice(0, 42))
            if (!response.ok() || page.url() !== origin + path || !text || overflow || broken) {
                failures.push(width + ' ' + name + ' ' + page.url())
            }
            if (width === 390 && featured.includes(name) && process.argv.includes('--preview')) {
                const png = await page.screenshot({ animations: 'disabled', style: 'nextjs-portal{display:none!important}' })
                shots.set(name, png.toString('base64'))
            }
            await page.close({ runBeforeUnload: false })
        }
        await context.close()
    }
    if (failures.length) throw Error(failures.join('\n'))
    if (shots.size) {
        const sheet = await browser.newPage({ viewport: { width: 1776, height: 972 }, deviceScaleFactor: 2 })
        await sheet.setContent(`<style>
            body {margin:0; display:flex; justify-content:center; gap:32px; padding-top:64px;
                background:linear-gradient(125deg,#f8ecea,#f4f2f2 52%,#f5eae3)}
            img {width:390px;height:844px;border-radius:32px;
                box-shadow:0 14px 34px #4b263220,0 1px 3px #4b263214,0 0 0 1px #fff}
        </style>${featured.map(name => '<img src="data:image/png;base64,' + shots.get(name) + '">').join('')}`)
        await sheet.screenshot({ path: fileURLToPath(new URL('../../duribun-app-preview-v10.png', import.meta.url)) })
    }
} finally {
    await browser.close()
}
