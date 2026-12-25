import { describe, expect, it } from 'vitest'

import { checkEmailFields, emailMode, loginPath } from './email.utils'

describe('이메일 로그인 화면', () => {
    it('서버 응답이 없는 완료 화면과 잘못된 모드로는 이동하지 않는다', () => {
        for (const mode of ['verify', 'sent', 'updated', 'resend', 'unknown', ['email'], undefined]) {
            expect(emailMode(mode)).toBeUndefined()
        }
        for (const mode of ['email', 'signup', 'forgot', 'password']) expect(emailMode(mode)).toBe(mode)
    })

    it('이메일 화면을 오갈 때 원래 앱의 경로와 검색어를 보존한다', () => {
        const next = '/app/wish?q=두리&filter=both'
        const params = new URL(loginPath(next, 'signup'), 'https://journal.example').searchParams
        expect(params.get('mode')).toBe('signup')
        expect(params.get('next')).toBe(next)
        expect(loginPath('/app')).toBe('/login')
    })

    it('가입과 재설정은 8자 이상 비밀번호와 정확한 확인을 요구한다', () => {
        const data = new FormData()
        expect(checkEmailFields('signup', data)?.field).toBe('email')
        expect(checkEmailFields('password', data)?.field).toBe('password')
        data.set('email', 'person@example.test')
        data.set('password', 'short')
        expect(checkEmailFields('signup', data)?.field).toBe('password')
        expect(checkEmailFields('email', data)).toBeUndefined()
        data.set('password', ' first  ')
        data.set('confirm', 'first')
        expect(checkEmailFields('password', data)?.field).toBe('confirm')
        data.set('confirm', ' first  ')
        expect(checkEmailFields('signup', data)).toBeUndefined()
        expect(checkEmailFields('password', data)).toBeUndefined()
    })

    it('찾기에는 올바른 이메일만 필요하다', () => {
        const data = new FormData()
        data.set('email', 'person@')
        expect(checkEmailFields('forgot', data)?.field).toBe('email')
        data.set('email', 'person@example.test')
        expect(checkEmailFields('forgot', data)).toBeUndefined()
    })
})
