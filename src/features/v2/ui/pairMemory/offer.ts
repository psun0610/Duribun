import type { lookup, Memory } from './lookup'

// The server consumes the daily slot even if the effect awaiting it is replaced.
// Keep only the receipt for this view and validate it again after a refresh.
export const createOffer = (read:typeof lookup, space:string, target?:string) => {
    let receipt:Pick<NonNullable<Memory['story']>,'key'|'id'> | undefined
    let pending:Promise<Memory | undefined> | undefined
    return async () => {
        if (pending) await pending
        const previous=receipt
        const request=previous
            ? read(space,'open',previous.id,previous.key)
            : read(space,'offer',target)
        pending=request
        try {
            const result=await request
            if (result?.story) receipt={key:result.story.key,id:result.story.id}
            return result
        } finally {
            if (pending===request) pending=undefined
        }
    }
}
