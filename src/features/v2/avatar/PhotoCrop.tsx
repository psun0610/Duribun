'use client'

import {useId, useLayoutEffect, useRef, useState} from 'react'
import type {KeyboardEvent, PointerEvent} from 'react'
import {Minus, Plus} from 'lucide-react'
import {Button, ErrorState, Input} from '@/components/ui'
import {constrain, cropPhoto, maxZoom, type Crop, type Point} from './crop'
import s from './ProfilePhotoPicker.module.scss'

function gesture(pointers: Map<number, Point>) {
    const [a, b = a] = pointers.values()
    return {x: (a.x+b.x)/2, y: (a.y+b.y)/2, distance: Math.hypot(b.x-a.x, b.y-a.y)}
}

export function PhotoCrop({image, apply}: {image: HTMLCanvasElement; apply: (value: string) => void}) {
    const canvas = useRef<HTMLCanvasElement>(null)
    const pointers = useRef(new Map<number, Point>())
    const [crop, set] = useState<Crop>({x: 0, y: 0, zoom: 1})
    const [failed, fail] = useState(false)
    const hint = useId()
    const short = Math.min(image.width, image.height)
    const long = Math.max(image.width, image.height)
    // Fit the whole photo at 1×. The circular viewport stays fixed as the image moves.
    const diameter = short / long
    useLayoutEffect(() => {
        const el = canvas.current
        const ctx = el?.getContext('2d')
        if (!ctx || !el) return
        const edge = el.width
        const scale = edge * crop.zoom / long
        ctx.fillStyle = '#202123'
        ctx.fillRect(0, 0, edge, edge)
        ctx.drawImage(image, edge * (0.5 + crop.x * diameter) - image.width * scale / 2,
            edge * (0.5 + crop.y * diameter) - image.height * scale / 2,
            image.width * scale, image.height * scale)
        ctx.beginPath()
        ctx.rect(0, 0, edge, edge)
        ctx.arc(edge/2, edge/2, diameter * edge/2, 0, Math.PI*2)
        ctx.fillStyle = 'rgba(0,0,0,.52)'
        ctx.fill('evenodd')
        ctx.beginPath()
        ctx.arc(edge/2, edge/2, Math.max(0, diameter * edge/2 - 1), 0, Math.PI*2)
        ctx.lineWidth = 4
        ctx.strokeStyle = 'white'
        ctx.stroke()
    }, [image, diameter, long, crop])

    function down(e: PointerEvent<HTMLCanvasElement>) {
        if (e.button !== 0 || pointers.current.size >= 2) return
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.current.set(e.pointerId, {x: e.clientX, y: e.clientY})
    }
    function move(e: PointerEvent<HTMLCanvasElement>) {
        const active = pointers.current
        if (!active.has(e.pointerId)) return
        const before = gesture(active)
        active.set(e.pointerId, {x: e.clientX, y: e.clientY})
        const after = gesture(active)
        const box = e.currentTarget.getBoundingClientRect()
        const unit = box.width * diameter
        const factor = before.distance > 1 ? after.distance / before.distance : 1
        set(old => {
            const zoom = Math.max(1, Math.min(maxZoom, old.zoom * factor))
            const ratio = zoom / old.zoom
            const dx = (before.x - box.left - box.width / 2) / unit
            const dy = (before.y - box.top - box.height / 2) / unit
            return constrain(image, {
                zoom,
                x: (old.x - dx) * ratio + dx + (after.x - before.x) / unit,
                y: (old.y - dy) * ratio + dy + (after.y - before.y) / unit,
            })
        })
    }
    function release(e: PointerEvent<HTMLCanvasElement>) {
        pointers.current.delete(e.pointerId)
    }
    function resize(value: number) {
        set(old => {
            const zoom = Math.min(maxZoom, Math.max(1, value))
            return constrain(image, {x: old.x * zoom / old.zoom, y: old.y * zoom / old.zoom, zoom})
        })
    }
    function key(e: KeyboardEvent<HTMLCanvasElement>) {
        const step = e.shiftKey ? 0.1 : 0.02
        const direction: Record<string, Point> = {
            ArrowLeft: {x: -step, y: 0}, ArrowRight: {x: step, y: 0},
            ArrowUp: {x: 0, y: -step}, ArrowDown: {x: 0, y: step},
        }
        const delta = direction[e.key]
        if (delta) set(old => constrain(image, {...old, x: old.x + delta.x, y: old.y + delta.y}))
        else if (e.key === '+' || e.key === '=') resize(crop.zoom + 0.1)
        else if (e.key === '-') resize(crop.zoom - 0.1)
        else return
        e.preventDefault()
        e.stopPropagation()
    }
    return <>
        <canvas ref={canvas} width={1024} height={1024} className={s.crop} tabIndex={0}
            aria-label="사진 위치 조절" aria-describedby={hint} onKeyDown={key}
            onPointerDown={down} onPointerMove={move} onPointerUp={release}
            onLostPointerCapture={release} onPointerCancel={release} />
        <div className={s.zoom}>
            <Button variant="ghost" size="icon" aria-label="축소" disabled={crop.zoom <= 1}
                onClick={() => resize(crop.zoom - 0.25)}><Minus/></Button>
            <Input unstyled type="range" aria-label="사진 확대" min={1} max={maxZoom} step={0.01}
                value={crop.zoom} aria-valuetext={Math.round(crop.zoom*100)+'%'}
                onChange={e => resize(Number(e.currentTarget.value))}/>
            <Button variant="ghost" size="icon" aria-label="확대" disabled={crop.zoom >= maxZoom}
                onClick={() => resize(crop.zoom + 0.25)}><Plus/></Button>
        </div>
        <p id={hint} className={s.hint}>사진을 끌거나 방향키로 원 안에 맞춰 주세요.</p>
        {failed && <ErrorState message="사진을 자르지 못했어요. 다른 사진을 선택해 주세요."/>}
        <div data-sheet-actions>
            <Button size="lg" onClick={() => {
                let data: string
                try { data = cropPhoto(image, crop) } catch { fail(true); return }
                apply(data)
            }}>이 사진 사용</Button>
        </div>
    </>
}
