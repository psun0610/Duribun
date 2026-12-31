'use client'

import {Camera, Images, UserRound} from 'lucide-react'
import {useCallback, useEffect, useRef, useState} from 'react'
import {Avatar, Button, ErrorState, Input, MenuItem, MenuList, Spinner} from '@/components/ui'
import {BottomSheet} from '@/components/ui/BottomSheet'
import {frame, readAlbumPhoto} from './crop'
import {PhotoCrop} from './PhotoCrop'
import s from './ProfilePhotoPicker.module.scss'

type Props = {current?: string | null; initial?: string; onApply: (dataUrl: string) => void}
type Step = 'closed' | 'choose' | 'request' | 'camera' | 'read' | 'crop'

function release(stream?: MediaStream | null) {
    stream?.getTracks().forEach(track => track.stop())
}

export function ProfilePhotoPicker({current, initial, onApply}: Props) {
    const file = useRef<HTMLInputElement>(null)
    const stream = useRef<MediaStream | null>(null)
    const video = useRef<HTMLVideoElement>(null)
    const attempt = useRef(0)
    const [step, show] = useState<Step>('closed')
    const [photo, preview] = useState<HTMLCanvasElement>()
    const [error, warn] = useState('')
    const [ready, setReady] = useState(false)

    const stop = useCallback(() => {
        // A permission request may finish after cancellation, unmount or a new attempt.
        attempt.current++
        release(stream.current)
        stream.current = null
        if (video.current) video.current.srcObject = null
    }, [])

    const reset = useCallback((next: Step = 'closed', message = '') => {
        stop()
        setReady(false)
        preview(undefined)
        show(next)
        warn(message)
    }, [stop])

    useEffect(() => {
        const leave = () => reset()
        const hide = () => {
            if (document.hidden && (stream.current || step === 'request')) leave()
        }
        window.addEventListener('pagehide', leave)
        document.addEventListener('visibilitychange', hide)
        return () => {
            window.removeEventListener('pagehide', leave)
            document.removeEventListener('visibilitychange', hide)
        }
    }, [step, reset])
    useEffect(() => stop, [stop])

    function unavailable() {
        reset('choose', '카메라를 사용할 수 없어요. 기기 권한을 확인하거나 앨범에서 선택해 주세요.')
    }

    async function startCamera() {
        reset('request')
        const id = attempt.current
        if (!navigator.mediaDevices?.getUserMedia) return unavailable()
        try {
            const live = await navigator.mediaDevices.getUserMedia({
                video: {facingMode: {ideal: 'user'}}, audio: false,
            })
            if (attempt.current !== id) return release(live)
            stream.current = live
            const track = live.getVideoTracks()[0]
            if (!track || track.readyState === 'ended') return unavailable()
            track.addEventListener('ended', () => {
                if (id === attempt.current) unavailable()
            }, {once: true})
            show('camera')
        } catch {
            if (attempt.current === id) unavailable()
        }
    }

    useEffect(() => {
        const player = video.current
        if (step !== 'camera' || !player || !stream.current) return
        const id = attempt.current
        player.srcObject = stream.current
        void player.play().catch(() => {
            if (id === attempt.current) reset('choose', '촬영을 시작하지 못했어요. 다시 시도해 주세요.')
        })
    }, [step, reset])

    function capture() {
        if (!video.current || !ready) return
        try {
            const picture = frame(video.current)
            stop()
            preview(picture)
            show('crop')
        } catch {
            unavailable()
        }
    }

    async function select(item: File) {
        reset('read')
        const id = attempt.current
        try {
            const picture = await readAlbumPhoto(item)
            if (attempt.current !== id) return
            preview(picture)
            show('crop')
        } catch {
            if (attempt.current === id) reset('choose', item.size > 32 * 1024 * 1024
                ? '32MB 이하의 사진을 선택해 주세요.' : '사진을 열 수 없어요. 다른 사진을 선택해 주세요.')
        }
    }

    const choosing = step === 'choose'
    const title = step === 'crop' ? '사진 미리보기' : step === 'camera' || step === 'request' ? '사진 찍기' : '내 프로필 사진'
    return <>
        <Button variant="custom" className={s.trigger} aria-haspopup="dialog" aria-label="사진 선택"
            onClick={() => reset('choose')}>
            <span className={s.portrait}>
                {current || initial ?
                    <Avatar name={initial || '나'} src={current} size={108} imageClassName={s.image}/> :
                    <UserRound size={44} aria-hidden/>}
                <span className={s.badge}><Camera aria-hidden size={18}/></span>
            </span>
            사진 선택
        </Button>
        {step !== 'closed' && <BottomSheet title={title} fullMobile={!choosing} multiStep={!choosing}
            close={() => reset()} canDismiss={() => {stop(); return true}}
            back={!choosing && '사진 선택으로 돌아가기'} onBack={choosing ? undefined : () => reset('choose')}>
            {choosing && <>
                {error && <ErrorState message={error}/>}
                <Input type="file" unstyled hidden ref={file} aria-label="앨범 사진"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif"
                    onChange={event => {
                        const item = event.currentTarget.files?.[0]
                        event.currentTarget.value = ''
                        if (item) void select(item)
                    }}/>
                <MenuList>
                    <MenuItem icon={<Images/>} label="앨범에서 선택" onClick={() => file.current?.click()}/>
                    <MenuItem icon={<Camera/>} label="사진 찍기" onClick={startCamera}/>
                </MenuList>
                <Button variant="neutral" size="lg" onClick={() => reset()}>취소</Button>
            </>}
            {(step === 'read' || step === 'request') &&
                <div className={s.pending} role="status" aria-label={step === 'read' ? '사진 여는 중' : '카메라 준비 중'}><Spinner/></div>}
            {step === 'camera' && <>
                <video muted playsInline autoPlay aria-label="카메라 미리보기" className={s.live} ref={video}
                    onCanPlay={() => setReady(true)} onError={unavailable}/>
                <Button size="lg" leftIcon={<Camera/>} onClick={capture} disabled={!ready}>촬영</Button>
            </>}
            {step === 'crop' && photo && <PhotoCrop image={photo} apply={value => {
                onApply(value)
                reset()
            }}/>}
            {!choosing && <Button variant="ghost" size="lg" onClick={() => reset()}>취소</Button>}
        </BottomSheet>}
    </>
}
