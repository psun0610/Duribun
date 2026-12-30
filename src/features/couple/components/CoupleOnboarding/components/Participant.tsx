import { Avatar } from '@/components/ui'
import type { ParticipantProps } from '../types/coupleOnboarding.types'
import styles from '../CoupleOnboarding.module.scss'

export const Participant = ({person}: ParticipantProps) => {
    if (!person) return null
    return <div>
        <Avatar className={styles.avatar} src={person.avatarUrl} name={person.displayName} size={76}/>
        <strong>{person.displayName}</strong>
    </div>
}
