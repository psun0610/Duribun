export interface DayNote {
    date: string
    title: string
    line: string
    cover: string | null
    order: string[]
    revision: number
}

export interface DayInput extends Omit<DayNote,'cover'> {
    cover?: string | null
    visits: {id:string; version:number; time:string|null}[]
}

export type Notes = Record<string,DayNote>
export type DayStatus = 'saved' | 'stale' | 'error'
