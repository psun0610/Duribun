import Image from 'next/image'
import { useState } from 'react'

import type { ParticipantProps } from '../types/coupleOnboarding.types'
import styles from '../CoupleOnboarding.module.scss'

export const Participant = ({person}: ParticipantProps) => {
    const [broken, setBroken] = useState(false)
    if (!person) return null
    const photo = person.avatarUrl
    return <div>
        <span className={styles.avatar} aria-hidden>
            {photo?.startsWith('https://') && !broken
                ? <Image src={photo} unoptimized alt="" width={76} height={76} referrerPolicy="no-referrer"
                    onError={() => setBroken(true)}/>
                : [...person.displayName][0]}
        </span>
        <strong>{person.displayName}</strong>
    </div>
}
