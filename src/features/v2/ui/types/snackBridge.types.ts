export interface SnackLink {
    port: MessagePort
    hello: unknown
}
export type SnackResult = 'earned' | 'cancelled' | 'unavailable' | 'error'
