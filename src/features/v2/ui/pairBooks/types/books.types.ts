import type { ReactNode } from 'react'
import type { Session } from '../../types/ui.types'

export type Side = 0 | 1
export type Point = [number,number,number]
export type Stroke = {pen:number; pts:Point[]}
export type Diary = {body:string; lines:Stroke[]; sky:number}
export type Draft = Diary & {redo:Stroke[]}
export type Page = {id:string; owner:Side; date:string}
export type Sky = {id:string; from:Side; read:boolean; lines:Point[][]}
export type Crop = {frame:number; x:number; y:number; ratio:number; scale:number}
export type Picture = Crop & {photo:string|null; src:string}
export interface Snapshot {
    revision:number
    photo:string|null
    frameId:string|null
    album:Picture[]
    pages:Page[]
    letter:Sky|null
}
export interface PairBooksProps {
    session:Session
    children:ReactNode
    stale?:number
    notify?:()=>void
    onPanel?:(shown:boolean)=>void
}
export type Panel = {kind:'frame'|'book'; i:number}
export interface EventProps {outdoor:boolean; night:boolean; busy:boolean}
export type Moment = {kind:'birthday'|'couple'|'sky'; i:Side}
export interface DetailsProps {
    i:number
    go:()=>void
    night:boolean
    trip?:{open?:boolean;accept?:boolean}
    disabled:boolean
}
export interface SkyLetterProps {
    locked:boolean
    onSketch:(shown:boolean)=>void
    onWatch?:(shown:boolean)=>void
    sunset:boolean
    dual?:boolean
}
export type Flip = {target:number; p:number; bend:number}
export interface Drag extends Flip {
    id:number;x:number;y:number;w:number;h:number;time:number;prev:number;speed:number;drag:boolean;dir:number
}
export type Update = (values:Partial<Draft>)=>void
export type Paint = {lines:Stroke[];redo:Stroke[];editable:boolean; change:Update}
export interface BookProps {
    owner:Side
    pages:Page[]
    draft:Draft
    update:Update
    save:()=>Promise<boolean>
}
