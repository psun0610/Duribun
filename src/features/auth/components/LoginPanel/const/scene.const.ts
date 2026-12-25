import type { DuriPose } from '../types/loginPanel.types'

export const NEXT_POSE: Record<DuriPose, DuriPose> = {
    hello: 'trip',
    trip: 'letter',
    letter: 'hello',
}

export const POSE_DESCRIPTION: Record<DuriPose, string> = {
    hello: '두리가 손을 흔들어요.',
    trip: '두리가 카메라를 들었어요.',
    letter: '두리가 편지를 가져왔어요.',
}
