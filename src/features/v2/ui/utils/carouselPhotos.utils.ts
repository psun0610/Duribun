// Keep requested slides mounted for backtracking, but only while still visible to this viewer.
export const carouselPhotos = (photos: readonly {id:string}[], index:number, previous:ReadonlySet<string>, loop=false) => {
    const requested = new Set<string>()
    photos.forEach(({id}, position) => {
        const distance=Math.abs(position-index)
        if (distance <= 1 || (loop && distance===photos.length-1) || previous.has(id)) requested.add(id)
    })
    if (requested.size === previous.size && [...requested].every(id => previous.has(id))) return previous
    return requested
}
