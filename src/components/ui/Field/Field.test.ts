import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
    Checkbox, Input, Select, SelectField, Textarea, TextareaField, TextField,
} from './index'
import styles from './Field.module.scss'

describe('공통 입력 요소', () => {
    it('래퍼 없이 입력 속성과 호출한 화면의 클래스를 유지한다', () => {
        const markup = renderToStaticMarkup(createElement(Input, {
            className: 'search', name: 'place', size: 12, required: true,
            'aria-invalid': true, 'aria-describedby': 'problem',
        }))
        expect(markup).toMatch(/^<input /)
        expect(markup).toContain(`class="${styles.control} search"`)
        expect(markup).toContain('name="place"')
        expect(markup).toContain('size="12"')
        expect(markup).toContain('required=""')
        expect(markup).toContain('aria-invalid="true"')
        expect(markup).toContain('aria-describedby="problem"')
    })

    it('선택 목록과 여러 줄 입력의 네이티브 동작에 필요한 속성을 보존한다', () => {
        const select = renderToStaticMarkup(createElement(Select, {
            size: 3, defaultValue: 'one',
        }, createElement('option', { value: 'one' }, '하나')))
        const textarea = renderToStaticMarkup(createElement(Textarea, {
            defaultValue: '기록', rows: 2, disabled: true,
        }))
        expect(select).toMatch(/^<select /)
        expect(select).toContain('size="3"')
        expect(select).toContain('selected=""')
        expect(textarea).toMatch(/^<textarea /)
        expect(textarea).toContain('rows="2"')
        expect(textarea).toContain('disabled=""')
        expect(textarea).toContain('>기록</textarea>')
    })

    it('체크박스는 전용 모양으로 렌더링하고 기본 선택을 유지한다', () => {
        const markup = renderToStaticMarkup(createElement(Checkbox, {
            name: 'unknown', defaultChecked: true,
        }))
        expect(markup).toMatch(/^<input /)
        expect(markup).toContain('type="checkbox"')
        expect(markup).toContain('checked=""')
        expect(markup).toContain(`class="${styles.checkbox}"`)
    })

    it.each(['file', 'hidden', 'radio', 'range', 'color'])(
        '특수 입력 %s에는 텍스트 필드 모양을 적용하지 않는다',
        type => {
            const markup = renderToStaticMarkup(createElement(Input, {
                type, className: 'native',
            }))
            expect(markup).toContain('class="native"')
        }
    )

    it('코드 입력의 unstyled 속성은 DOM에 보내지 않는다', () => {
        const markup = renderToStaticMarkup(createElement(Input, { unstyled: true }))
        expect(markup).not.toContain('class=')
        expect(markup).not.toContain('unstyled')
    })

    it('기존 라벨형 API도 같은 입력 요소를 사용한다', () => {
        const category = {
            label: '분류',
            selectClassName: 'custom',
            children: createElement('option', { value: 'cafe' }, '카페'),
        }
        const fields = [
            createElement(TextField, { label: '장소', inputClassName: 'custom' }),
            createElement(TextareaField, { label: '메모', textareaClassName: 'custom' }),
            createElement(SelectField, category),
        ]
        for (const field of fields) {
            const markup = renderToStaticMarkup(field)
            expect(markup).toMatch(/^<label /)
            expect(markup).toContain(styles.control)
            expect(markup).toContain('custom')
        }
    })
})
