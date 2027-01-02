import Image from 'next/image'
import type { ReactNode } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import styles from './Journal.module.scss'

export function DuriEmpty({title,description,action}:{title?:string;description:string;action?:ReactNode}) {
    return <EmptyState variant="compact" className={styles.empty}
        icon={<Image unoptimized loading="eager" src="/duri/hello.webp" alt="" width={100} height={112}/>}
        title={title} description={description} action={action}/>
}
