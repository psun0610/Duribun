export const isStaleRefreshTokenError = (error: unknown) => {
    if (!(error instanceof Error)) {
        return false
    }

    return (
        error.message.includes('Invalid Refresh Token') ||
        error.message.includes('Refresh Token Not Found') ||
        error.message.includes('Already Used')
    )
}

export function isTransientAuthError(error:unknown) {
    if (!error || typeof error !== 'object' || isStaleRefreshTokenError(error)) return false
    const {name,status,message}=error as {name?:string;status?:number;message?:string}
    return name==='AuthRetryableFetchError' || name==='TimeoutError' || status===0 ||
        status===408 || status===429 || (typeof status==='number' && status>=500) ||
        /failed to fetch|fetch failed|network error|timed out|ECONNRESET/i.test(message ?? '')
}
