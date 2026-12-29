'use client'

import { Button } from '@/components/ui/Button'
import Image from 'next/image'
import { useState } from 'react'

import type { GreetingProps, StartDuriProps } from './types/loginPanel.types'
import { NEXT_POSE, POSE_DESCRIPTION } from './const/scene.const'
import styles from './StartScene.module.scss'

const Greeting = ({ pose = 'hello', large }: GreetingProps) => {
    const [current, setCurrent] = useState(pose)
    return (
        <Button variant="custom" type="button" className={large ? styles.mascot : styles.mini}
            aria-label="두리에게 인사하기" onClick={() => setCurrent(NEXT_POSE[current])}>
            <Image key={current} src={'/duri/' + current + '.webp'} unoptimized loading="eager"
                width={210} height={210} alt="" />
            <span className={styles.description} aria-live="polite">{POSE_DESCRIPTION[current]}</span>
        </Button>
    )
}

export const StartDuri = ({ pose }: StartDuriProps) => <Greeting key={pose} pose={pose} />

export const StartScene = ({ pose }: StartDuriProps) => (
    <div className={styles.scene}>
        <Image src="/start/seoul.webp" className={styles.land} alt="" fill unoptimized loading="eager"
            fetchPriority="high" />
        <svg viewBox="0 0 350 310" preserveAspectRatio="none" aria-hidden="true">
            <path d="M79 88 C110 131 27 150 88 195 S210 132 185 103 S128 140 199 144 S271 133 285 110" />
        </svg>
        <span className={styles.first}>
            <Image src="/start/cake.webp" width={82} height={82} unoptimized loading="eager" alt="" />
        </span>
        <span className={styles.second}>
            <Image src="/start/sodam.webp" width={82} height={82} unoptimized loading="eager" alt="" />
        </span>
        <Greeting key={pose} pose={pose} large />
    </div>
)
