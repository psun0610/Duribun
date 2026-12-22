import type { Action, Category, Hit, Input, Kind, Result } from '../../types'

export interface Api {
    run: (action: Action, input?: Input) => Promise<Result>
    search: (query: string) => Promise<Result>
    upload: (data: FormData) => Promise<Result>
    logout: () => Promise<void>
    photo?: (path:string, thumb?:boolean) => string
}
export type Tab = 'home' | 'wish' | 'me'
export type Purpose = Exclude<Kind, 'legacy'>
export interface Entry {
    tab?: Tab
    add?: boolean
    id?: string
    write?: boolean
}
export interface Session {
    api: Api
    state: Result
    busy: boolean
    revision: number
    refresh: () => void
    save: (action: Action | 'upload', input: Input, file?: File) => Promise<Result>
    check: (result: Result) => Result
}
export interface Picked {
    name: string
    address: string
    category: Category
    hit?: Hit
}
export type Sheet = 'add' | 'candidate' | 'visited' | 'profile' | 'disconnect' | 'legacy'
export type Target = { id: string; write?: boolean; done?: boolean; visit?: boolean }
export interface Saved { id: string; kind: Kind }
