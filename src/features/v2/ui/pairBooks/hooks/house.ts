import { createContext, useContext } from 'react'
import type { useBooks } from './useBooks'

export const HouseContext=createContext<ReturnType<typeof useBooks>|null>(null)
export function useHouse() {
    const house=useContext(HouseContext)
    if(!house) throw new Error('PairBooks provider')
    return house
}
