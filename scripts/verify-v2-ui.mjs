// Start the development server first. Optional --preview writes a four-screen PNG.
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const origin = 'http://127.0.0.1:' + (process.env.PORT || '3210')
const screens = ['home', 'empty', 'wish', 'me', 'locked', 'deleting', 'detail', 'compare', 'write', 'waiting', 'add', 'error']
const routes = {
    login: '/login',
    invite: '/couple/qa?screen=onboarding-wait',
    ...Object.fromEntries(screens.map(name => [name, '/dev/v2-qa?screen=' + name])),
}
const featured = ['login', 'home', 'wish', 'compare']
const expected = {
    login: '둘만 보는 장소', invite: '상대를 기다리고 있어요', home: '24곳', empty: '첫 장소',
    wish: '내 관심 취소', me: '산책단', locked: '연결 끊기를 신청', deleting: '기록을 지우고',
    detail: '함께 보는 사진', compare: '둘의 평균', write: '아래 숫자로',
    waiting: '상대가 별점을 남기면', add: '어디에 남길까요', error: '연결 상태를 확인',
}
const shots = new Map()
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const failures = []
try {
    for (const width of [360, 390]) {
        const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
        for (const [name, path] of Object.entries(routes)) {
            const page = await context.newPage()
            page.on('pageerror', err => failures.push(page.url() + ' ' + err.message))
            const response = await page.goto(origin + path, { waitUntil: 'load' })
            await page.waitForFunction(label => document.body.innerText.includes(label), expected[name])
            await page.evaluate(() => document.fonts.ready)
            const { text, overflow, broken } = await page.evaluate(() => ({
                text: document.body.innerText.trim().replace(/\s+/g, ' '),
                overflow: document.documentElement.scrollWidth - innerWidth,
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
        await sheet.screenshot({ path: fileURLToPath(new URL('../../duribun-app-preview-v2.png', import.meta.url)) })
    }
} finally {
    await browser.close()
}
