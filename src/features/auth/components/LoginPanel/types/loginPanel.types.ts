export interface LoginPanelProps {
    hasAuthError?: boolean
    hasEmailSent?: boolean
    next?: string
}

export type DuriPose = 'hello' | 'trip' | 'letter'

export interface StartDuriProps {
    pose?: DuriPose
}
