// Keep requested slides mounted for backtracking, but only while still visible to this viewer.
export const carouselPhotos = (photos: readonly {id:string}[], index:number, previous:ReadonlySet<string>) => {
    const requested = new Set<string>()
    photos.forEach(({id}, position) => {
        if (Math.abs(position-index) <= 1 || previous.has(id)) requested.add(id)
    })
    if (requested.size === previous.size && [...requested].every(id => previous.has(id))) return previous
    return requested
}
