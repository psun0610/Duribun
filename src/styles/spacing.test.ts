import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Keep legacy SCSS, route loading states and the current app under the same contract.
const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter(name => name.endsWith('.scss') || name.endsWith('.css'))

const spacing = /(?<![\w$-])((?:row-|column-)?gap|(?:padding|margin)(?:-(?:block|inline|left|right|top|bottom|start|end)){0,2})\s*:\s*([^;{}]+)/g
const literal = /[\d.](?:px|r?em|%|[dsl]?(?:vw|vh)|vmin|ch)/
const fixed = (value: string) => {
    // Relative layouts, safe areas, clipping and reserved control geometry can need calculations.
    let depth = 0
    let outer = ''
    for (const char of value) {
        if (char === '(') depth++
        if (!depth) outer += char
        if (char === ')') depth--
    }
    return literal.test(outer)
}

describe('공통 간격 규칙', () => {
    it('혼합 축약값의 고정 길이까지 검사한다', () => {
        expect(fixed('0 var(--space-4) 7px auto')).toBe(true)
        expect(fixed('-.3rem')).toBe(true)
        expect(fixed('0 calc((100cqw - 5 * var(--control-gap)) / 12 - .5ch)')).toBe(false)
        expect(fixed('0 var(--gutter) max(var(--space-24), env(safe-area-inset-bottom))')).toBe(false)
    })

    it('고정 padding, margin, gap은 공통 토큰에서 가져온다', () => {
        const errors: string[] = []
        for (const name of files) {
            const source = readFileSync(join('src', name), 'utf8')
                .replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' '))
                .replace(/^\s*\/\/.*$/gm, '')
            for (const match of source.matchAll(spacing)) {
                if (!fixed(match[2])) continue
                const line = source.slice(0, match.index).split('\n').length
                errors.push(name + ':' + line + ' ' + match[0])
            }
        }
        expect(errors).toEqual([])
    })
})

it('화면 글자 크기와 굵기는 전역 역할 토큰을 사용한다', () => {
    const root = readFileSync('src/styles/globals.scss', 'utf8')
    const errors: string[] = []
    for (const path of files.filter(file => file.endsWith('.scss'))) {
        const body = readFileSync(join('src', path), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
        for (const [, key, value] of body.matchAll(/\b(font-size|font-weight)\s*:\s*([^;}]+)/g)) {
            if (!/^(?:inherit|initial|unset|var\(--(?:weight|type)-[\w-]+\))$/.test(value.trim()))
                errors.push(path + ' ' + key + ' ' + value)
        }
        for (const [, key] of body.matchAll(/var\((--(?:weight|type|leading|tracking|feedback|motion)-[\w-]+)\)/g))
            if (!root.includes(key + ':')) errors.push(path + ' ' + key)
    }
    expect(errors).toEqual([])
})
