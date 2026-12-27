// addPhoto increments the place revision once. A different change, including
// a concurrent cover pick, must cause a conflict instead of being absorbed.
export function uploadBatch(version:number,existing:{id:string;cover?:boolean}[]=[]) {
    const completed = new Map<string,string|undefined>()
    return {
        added(draftId:string, photoId?:string) { completed.set(draftId,photoId) },
        order() {
            const photos=[...completed.values()].filter((id):id is string=>!!id)
            if (photos.length!==completed.size) return
            const keep=existing.filter(p=>p.cover).map(p=>p.id)
            return {photoIds:[...keep,...photos,...existing.filter(p=>!p.cover).map(p=>p.id)],version:version+photos.length}
        },
        selection(draftId:string) {
            const photoId = completed.get(draftId)
            return photoId ? {photoId,version:version+completed.size} : undefined
        },
    }
}
