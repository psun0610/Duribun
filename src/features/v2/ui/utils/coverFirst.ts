export function coverFirst<T extends { id: string }>(
    photos: readonly T[], coverId?: string | null
): T[] {
    const index = photos.findIndex(photo => photo.id === coverId)
    if (index <= 0) return [...photos]
    return [photos[index], ...photos.slice(0, index), ...photos.slice(index + 1)]
}
