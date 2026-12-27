// UUID v8 keeps the random bits and variant of a v4 request. Only new uploads
// use this version so old originals never pay for a missing Storage object.
// This is a performance hint only. Authorization always uses the original.
export function photoRequestId() {
    const id = crypto.randomUUID()
    return id.slice(0, 14) + '8' + id.slice(15)
}

export const expectsThumbnail = (requestId: string) => requestId[14] === '8'
