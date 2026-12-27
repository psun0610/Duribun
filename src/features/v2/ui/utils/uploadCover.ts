// addPhoto increments the place revision once. A different change, including
// a concurrent cover pick, must cause a conflict instead of being absorbed.
export function uploadBatch(version:number) {
    const completed = new Map<string,string|undefined>()
    return {
        added(draftId:string, photoId?:string) { completed.set(draftId,photoId) },
        selection(draftId:string) {
            const photoId = completed.get(draftId)
            return photoId ? {photoId,version:version+completed.size} : undefined
        },
    }
}
