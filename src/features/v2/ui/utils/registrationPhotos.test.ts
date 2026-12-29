import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PendingPhoto, Session } from '../types/ui.types'
import { preparePhoto } from './photo.utils'
import { readCaptureDate } from './photoDate.utils'
import { prepareRegistrationPhotos, uploadRegistrationPhotos } from './registrationPhotos'

vi.mock('./photo.utils', () => ({ preparePhoto: vi.fn() }))
vi.mock('./photoDate.utils', () => ({ readCaptureDate: vi.fn() }))

const file = (name: string) => new File([name], name + '.jpg', { type: 'image/jpeg' })

describe('장소 등록에서 사진 선택', () => {
    beforeEach(() => {
        vi.mocked(preparePhoto).mockReset().mockImplementation(async source => ({file: source}))
        vi.mocked(readCaptureDate).mockReset().mockResolvedValue(undefined)
    })

    it('촬영일은 원본에서 읽고 최적화된 파일은 공유·대표 지정 없이 보관한다', async () => {
        const original = file('original')
        const resized = file('resized')
        vi.mocked(preparePhoto).mockResolvedValueOnce({ file: resized })
        vi.mocked(readCaptureDate).mockResolvedValueOnce('2026-12-01')
        const { added, error } = await prepareRegistrationPhotos([original], 0)
        expect(error).toBe('')
        expect(readCaptureDate).toHaveBeenCalledWith(original)
        expect(added[0].file).toBe(resized)
        expect(added[0]).toMatchObject({ capturedOn: '2026-12-01', included: false, cover: false })
    })

    it('실패한 파일은 건너뛰고 기존 선택분을 포함해 10장까지 준비한다', async () => {
        const files = ['bad', 'a', 'b', 'extra'].map(file)
        vi.mocked(preparePhoto).mockResolvedValueOnce({ error: '지원하지 않는 형식이에요.' })
        const { added, error } = await prepareRegistrationPhotos(files, 8)
        expect(added.map(item => item.file.name)).toEqual(['a.jpg', 'b.jpg'])
        expect(added[0].id).not.toBe(added[1].id)
        expect(error).toContain('지원하지 않는 형식')
        expect(error).toContain('10장')
        expect(preparePhoto).toHaveBeenCalledTimes(3)
        expect(readCaptureDate).toHaveBeenCalledTimes(2)
    })

    it('화면을 닫으면 처리 중이던 파일과 이후 선택분을 추가하지 않는다', async () => {
        const task = new AbortController()
        vi.mocked(preparePhoto).mockImplementationOnce(async source => {
            task.abort()
            return { file: source }
        })
        const { added } = await prepareRegistrationPhotos([file('a'), file('b')], 0, task.signal)
        expect(added).toEqual([])
        expect(preparePhoto).toHaveBeenCalledTimes(1)
        expect(readCaptureDate).not.toHaveBeenCalled()
    })
})

const fixture = () => {
    const save = vi.fn<Session['save']>().mockResolvedValue({ ok: true })
    const session: Session = {
        save, busy: false, revision: 0, state: { ok: true }, refresh: vi.fn(), check: r => r,
        api: { run: vi.fn(), locate: vi.fn(), search: vi.fn(), upload: vi.fn(), logout: vi.fn() },
    }
    const items: PendingPhoto[] = ['a', 'b', 'c'].map(id => ({
        id, file: file(id), included: false, cover: false,
    }))
    items[0].capturedOn = '2026-12-01'
    return { session, save, items }
}

describe('장소가 저장된 뒤 사진 전송', () => {
    it('사진이 없으면 저장 요청을 따로 보내지 않는다', async () => {
        const { session, save } = fixture()
        expect(await uploadRegistrationPhotos(session, 'place', [])).toEqual({ remaining: [] })
        expect(save).not.toHaveBeenCalled()
    })

    it('이전 사진의 성공을 기다리고 장소 ID와 촬영일만 파일과 함께 보낸다', async () => {
        const { session, save, items } = fixture()
        const upload = uploadRegistrationPhotos(session, 'place', items)
        expect(save).toHaveBeenCalledTimes(1)
        expect(await upload).toEqual({ remaining: [] })
        expect(save.mock.calls).toEqual(items.map(item =>
            ['upload', { id: 'place', capturedOn: item.capturedOn }, item.file]))
    })

    it('두 번째 실패 시 두 번째와 세 번째만 다시 시도한다', async () => {
        const { session, save, items } = fixture()
        save.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: 'invalid_photo' })
        const result = await uploadRegistrationPhotos(session, 'place', items)
        expect(result.remaining).toEqual(items.slice(1))
        expect(result.error).toContain('형식과 크기')
        expect(save).toHaveBeenCalledTimes(2)
        expect(await uploadRegistrationPhotos(session, 'place', result.remaining)).toEqual({ remaining: [] })
        expect(save.mock.calls.map(call => call[2]?.name)).toEqual(['a.jpg', 'b.jpg', 'b.jpg', 'c.jpg'])
    })

    it('연결이 끊어져도 완료된 사진은 재전송하지 않는다', async () => {
        const { session, save, items } = fixture()
        save.mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error('offline'))
        const result = await uploadRegistrationPhotos(session, 'place', items)
        expect(result.remaining).toEqual(items.slice(1))
        expect(result.error).toContain('연결 상태')
        expect(save).toHaveBeenCalledTimes(2)
    })

    it('선택 제한을 넘은 요청은 업로드를 시작하지 않는다', async () => {
        const { session, save, items } = fixture()
        const excess = Array.from({ length: 11 }, (_, index) => ({ ...items[0], id: String(index) }))
        const result = await uploadRegistrationPhotos(session, 'place', excess)
        expect(result.remaining).toEqual(excess)
        expect(result.error).toContain('10장')
        expect(save).not.toHaveBeenCalled()
    })
})
