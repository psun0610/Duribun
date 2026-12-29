import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Button } from './Button'

describe('공통 버튼', () => {
    it('기본 동작은 제출하지 않고, 지도와 목록에 필요한 자식 구조를 보존한다', () => {
        const markup = renderToStaticMarkup(createElement(Button, {
            variant: 'neutral', 'aria-pressed': true,
        }, createElement('b', null, '장소')))
        expect(markup).toContain('type="button"')
        expect(markup).toContain('aria-pressed="true"')
        expect(markup).toContain('><b>장소</b></button>')
        expect(markup).not.toContain('disabled')
    })

    it('제출 버튼의 폼 값과 접근성 정보를 전달한다', () => {
        const markup = renderToStaticMarkup(createElement(Button, {
            type: 'submit', name: 'provider', value: 'email', 'aria-label': '로그인',
        }, '확인'))
        expect(markup).toContain('type="submit"')
        expect(markup).toContain('name="provider"')
        expect(markup).toContain('value="email"')
        expect(markup).toContain('aria-label="로그인"')
    })

    it('로딩 중에는 이름과 스피너를 남기고 중복 제출을 막는다', () => {
        const markup = renderToStaticMarkup(createElement(Button, {
            isLoading: true, disabled: false, 'aria-busy': false,
        }, '저장하기'))
        expect(markup).toContain('aria-busy="true"')
        expect(markup).toContain('disabled=""')
        expect(markup).toContain('aria-hidden="true"')
        expect(markup).toContain('저장하기')
    })

    it('외부에서 지정한 비활성 및 로딩 상태도 유지한다', () => {
        const markup = renderToStaticMarkup(createElement(Button, {
            variant: 'ghost', 'aria-busy': true, disabled: true,
        }, '조회'))
        expect(markup).toContain('aria-busy="true"')
        expect(markup).toContain('disabled=""')
    })
})
