import { mkdirSync } from 'node:fs'

import { chromium } from 'playwright'

const BASE_URL = process.env.CAPTURE_BASE_URL ?? 'http://localhost:3000'
const OUT_DIR = 'artifacts/screens'

// 개발 서버의 Next.js 표시 뱃지가 화면 왼쪽 아래를 가려서 감춥니다.
const HIDE_DEV_BADGE = 'nextjs-portal { display: none !important; }'

const TARGETS = [
    { name: '01-landing', path: '/' },
    { name: '02-login', path: '/login' },
    { name: '03-places-feed', path: '/dev/ui-preview?screen=places-feed' },
    { name: '04-places-list', path: '/dev/ui-preview?screen=places-list' },
    { name: '05-places-empty', path: '/dev/ui-preview?screen=places-empty' },
    { name: '06-place-new', path: '/dev/ui-preview?screen=place-new' },
    {
        name: '07-place-new-results',
        path: '/dev/ui-preview?screen=place-new',
        async setup(page) {
            await page.fill('input[name="query"]', '브런치')
            await page.press('input[name="query"]', 'Enter')
            await page.waitForTimeout(2500)

            const firstResult = page.locator('button[aria-pressed]').first()

            if (await firstResult.count()) {
                await firstResult.click()
                await page.waitForTimeout(400)
            }
        },
    },
    {
        name: '08-place-new-manual',
        path: '/dev/ui-preview?screen=place-new',
        async setup(page) {
            await page.getByRole('tab', { name: '직접 적기' }).click()
            await page.waitForTimeout(500)
        },
    },
    { name: '09-review-writer', path: '/dev/v2-qa?screen=write' },
    {
        name: '10-review-writer-filled',
        path: '/dev/v2-qa?screen=write',
        async setup(page) {
            const writer = page.getByRole('dialog', { name: '별점 남기기' })
            await writer.getByRole('button', { name: '상세 평가' }).click()
            for (const slider of await writer.getByRole('slider').all()) {
                await slider.press('End')
            }
            await writer.getByRole('textbox', { name: '한 줄 후기' })
                .fill('창가 자리가 최고. 햇살이 너무 예뻤던 날')
            await writer.getByRole('button', { name: '조용해요' }).click()
            await writer.getByRole('slider').first().scrollIntoViewIfNeeded()
        },
    },
    {
        name: '11-review-writer-bottom',
        path: '/dev/v2-qa?screen=write',
        async setup(page) {
            await page.getByRole('button', { name: '비추천', exact: true }).scrollIntoViewIfNeeded()
            await page.locator('dialog[open] input[type="file"]').last().scrollIntoViewIfNeeded()
        },
    },
    { name: '12-review-detail', path: '/dev/v2-qa?screen=compare' },
]

mkdirSync(OUT_DIR, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({
    deviceScaleFactor: 2,
    viewport: { height: 900, width: 390 },
})

const consoleErrors = []
page.on('console', message => {
    if (message.type() === 'error') {
        consoleErrors.push(message.text())
    }
})

const results = []

for (const target of TARGETS) {
    consoleErrors.length = 0
    await page.goto(`${BASE_URL}${target.path}`, { waitUntil: 'networkidle' })
    await page.addStyleTag({ content: HIDE_DEV_BADGE })
    await page.waitForTimeout(500)

    let setupError = null

    if (target.setup) {
        try {
            await target.setup(page)
        } catch (error) {
            setupError = String(error).split('\n')[0]
        }
    }

    await page.screenshot({
        fullPage: true,
        path: `${OUT_DIR}/${target.name}.png`,
    })

    results.push({
        errors: [...consoleErrors],
        screen: target.name,
        setupError,
    })
}

console.log(JSON.stringify(results, null, 2))

await browser.close()
