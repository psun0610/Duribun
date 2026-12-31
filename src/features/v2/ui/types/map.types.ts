import type { ReactNode } from 'react'
import type { useMap } from '../hooks/useMap'
import type { Pin, Place } from '../../types'


export type Point = [number, number]
export type Located = Place & Pin
export type HomeArea = { sampled:boolean; ids:string[]; target?:Located; center?:Point }
export type Camera = { center: Point; zoom: number }
export type Pixel = { x: number; y: number }
export type Marker = Pixel & { places: Located[]; region?: string }
export type Label = Pixel & { text: string; point: Point }
export type DuriProps = {
    count: number
    pose?: 'hello' | 'full' | 'letter' | 'trip' | 'coffee' | 'meal' | 'ticket'
}
export type PinPickerProps = {
    value: Pin | null
    onChange: (pin: Pin | null) => void
    address?: string
    expanded?: boolean
    required?:boolean
}
export type MapScene = {
    mode: 'home' | 'map' | 'pick' | 'preview'
    pins: Located[]
    region: string
    focus?: Located
    pendingFocus?: boolean
    homeCenter?: Point
    start?: Pin | null
    reset?: number
    counts?: Record<string, number>
}

export type MapSurfaceProps = {
    atlas?: {wide:boolean; counts:Record<string,number>; onRegion:(region:string)=>void; onGroup:(marker:Marker)=>void}
    map: ReturnType<typeof useMap>
    home?: string
    preview?: { address: string; live: boolean; sourceUrl?: string | null }
    placePins?: ReactNode
    children?: ReactNode
    onTap?: (p:Pixel) => void
}
