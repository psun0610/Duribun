import type { Input, Place, Result } from '../../types'
import type { PendingPhoto, Session } from '../types/ui.types'
import { unavailable } from './journal.utils'
import { uploadBatch } from './uploadCover'

// Keep this snapshot alive across retries, even after the editor unmounts.
// Each successful API call commits independently and advances the place once.
export interface ReviewJob {
    place: Place
    input: Input
    pending: PendingPhoto[]
    retained?: {id:string;cover:boolean;capturedOn?:string;ordered?:boolean}[]
    isActive?: () => boolean
    uploaded?: Map<string,string | undefined>
    ordered?: boolean
    coverSet?: boolean
    complete?: Result
}

const running = new WeakSet<ReviewJob>()

// A reopened editor works from a fresh version. Completed steps are part of
// that snapshot, so replaying them could overwrite the other person's edits.
export function retainedPhotos(job:ReviewJob,photos:NonNullable<Place['photos']>) {
    const saved = [...(job.retained ?? []),...job.pending.flatMap(item=>{
        const id=job.uploaded?.get(item.id)
        return id ? [{id,cover:item.cover,capturedOn:item.capturedOn,ordered:false}] : []
    })]
    return saved.filter(item=>photos.some(p=>p.mine && p.id===item.id)).map(item=>({
        ...item, ordered:!!job.ordered || !!item.ordered, cover:item.cover && !job.coverSet,
    }))
}

export async function saveReviewDraft(session:Session, job:ReviewJob):Promise<Result> {
    if (running.has(job)) return {ok:false,error:'busy'}
    if (job.complete) return job.complete
    const {place, input, pending} = job
    const {id, photos = []} = place
    if (input.id !== id || input.version !== place.version ||
        new Set(pending.map(item => item.id)).size !== pending.length ||
        pending.filter(item => item.cover).length > 1) return {ok:false,error:'invalid'}
    if (photos.filter(p => p.mine).length + pending.length > 10) return {ok:false,error:'photo_limit'}

    const save:Session['save'] = async (...args) => {
        if (job.isActive && !job.isActive()) return {ok:false,error:'unauthorized'}
        return session.save(...args)
    }
    running.add(job)
    try {
        const uploaded = job.uploaded ??= new Map()
        const ids = new Set(photos.map(photo => photo.id))
        const retained = (job.retained ?? []).filter(item=>ids.has(item.id))
        const unordered = retained.filter(item=>!item.ordered)
        const retainedIds = new Set(unordered.map(item=>item.id))
        // Already linked photos are part of the current version, not new uploads.
        const batch = uploadBatch(place.version-unordered.length,photos.filter(p=>!retainedIds.has(p.id)))
        for (const item of unordered) batch.added(item.id,item.id)
        const photoCategories = {...input.photoCategories as Record<string,string>}
        const photoConsents = {...input.photoConsents as Record<string,boolean>}
        let cover = retained.find(item=>item.cover)?.id
        for (const item of pending) {
            if (!uploaded.has(item.id)) {
                const result = await save('upload',{id,capturedOn:item.capturedOn},item.file)
                if (!result.ok) return result
                // A success without an ID is not a reason to upload the file twice.
                uploaded.set(item.id,result.photoId)
            }
            const photoId = uploaded.get(item.id)
            if (!photoId || ids.has(photoId)) return {ok:false,error:'conflict'}
            ids.add(photoId)
            batch.added(item.id,photoId)
            photoCategories[photoId] = 'private'
            photoConsents[photoId] = item.included
            if (item.cover) cover = photoId
        }

        let version = place.version + pending.length
        if (pending.length + unordered.length > 1) {
            if (!job.ordered) {
                const order = batch.order()
                if (!order) return {ok:false,error:'conflict'}
                const response = await save('orderPhotos',{id,...order})
                if (!response.ok) return response
                job.ordered = true
            }
            version++
        }
        if (cover) {
            if (!job.coverSet) {
                const response = await save('setCover',{id,photoId:cover,version})
                if (!response.ok) return response
                job.coverSet = true
            }
        }

        // The review RPC compares the author's last edit to the snapshot the
        // writer saw. Counting uploads here could mask an edit in another tab.
        const result = await save('review',{...input,photoCategories,photoConsents})
        if (result.ok) job.complete = result
        return result
    } catch {
        return unavailable()
    } finally {
        running.delete(job)
    }
}
