import type { RefObject } from 'react'
import type { Growth } from '../../types'
import type { Session } from './ui.types'
import type { useTrialSnack } from '../hooks/useTrialSnack'
import type { SnackOrigin } from '../pet/Biscuit'

export type DailyCare = NonNullable<Growth['care']>
export type Meal = NonNullable<DailyCare['kind']>
export type CareAction = Meal | 'pet' | 'sleep' | 'wake' | 'play' | 'catch'
export type Round = { roundId: string; combo?: number }
export type RecordCare = (kind: CareAction, round?: Round) => Promise<boolean>

export interface CareRoomProps {
    session: Session
    back: () => void
    openWardrobe: () => void
}

export interface CareStageProps {
    session: Session
    growth: Growth
    care: DailyCare
}

export interface TrialSnackOfferProps {
    date: number
    snack: ReturnType<typeof useTrialSnack>
}

export interface TrialSnackProps {
    selfId: string
    coupleId: string
    serverTime?: string
    isOpen: boolean
    open: () => void
    onEarned: (origin: Point) => void
}

export interface TreatShelfProps {
    trial?: TrialSnackProps
    care: DailyCare
    asleep: boolean
    blocked: boolean
    name: string
    names: [string, string]
    buddy: RefObject<HTMLButtonElement | null>
    onFeed: (kind: Meal, origin: SnackOrigin) => void
    onHistory: () => void
    historyOpen: boolean
    close: () => void
}

export type Point = { x:number; y:number }
export interface Gesture extends Point {
    id: number
    button: HTMLButtonElement
    target: HTMLButtonElement
    moved: boolean
    initial: string
    transform: string
}
