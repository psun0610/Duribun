import { PhotoAddButton } from './PhotoAddButton'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'

import { Button } from '@/components/ui'

import { PendingThumbnail } from './PendingThumbnail'
import type { PendingPhoto } from './types/ui.types'
import { MAX_REGISTRATION_PHOTOS, prepareRegistrationPhotos } from './utils/registrationPhotos'
import styles from './RegistrationPhotos.module.scss'

interface RegistrationPhotosProps {
    items: PendingPhoto[]
    change: (items: PendingPhoto[]) => void
    busy: boolean
    preparing: (value: boolean) => void
}

export const RegistrationPhotos = ({ items, change, busy, preparing }: RegistrationPhotosProps) => {
    const id = useId()
    const add = useRef<HTMLButtonElement>(null)
    const task = useRef<AbortController | null>(null)
    const [isPreparing, setIsPreparing] = useState(false)
    const [error, setError] = useState('')
    const isLocked = busy || isPreparing
    const isFull = items.length >= MAX_REGISTRATION_PHOTOS
    const errorId = error ? id + '-error' : undefined

    useEffect(() => () => task.current?.abort(), [])

    const handleSelection = async (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.currentTarget.files ?? [])
        event.currentTarget.value = ''
        if (!files.length || isLocked || task.current) return

        task.current = new AbortController()
        const { signal } = task.current
        signal.onabort = () => preparing(false)
        setError('')
        setIsPreparing(true)
        preparing(true)
        try {
            const result = await prepareRegistrationPhotos(files, items.length, signal)
            if (signal.aborted) return
            if (result.added.length) change([...items, ...result.added])
            setError(result.error)
        } finally {
            task.current = null
            if (!signal.aborted) {
                setIsPreparing(false)
                preparing(false)
            }
        }
    }

    const handleRemove = (photo: PendingPhoto) => {
        if (isLocked || task.current) return
        setError('')
        change(items.filter(item => item.id !== photo.id))
        requestAnimationFrame(() => add.current?.focus({ preventScroll: true }))
    }

    return (
        <div className={styles.field} role="group" aria-labelledby={id}>
            <span id={id} aria-live="polite">
                사진{items.length > 0 && ' ' + items.length + '/' + MAX_REGISTRATION_PHOTOS}
            </span>
            <div className={styles.tiles} aria-busy={isPreparing}>
                {items.map((photo, index) => (
                    <div key={photo.id} className={styles.tile}>
                        <PendingThumbnail file={photo.file} index={index} />
                        <Button variant="custom" size="icon" className={styles.remove}
                            aria-label={index + 1 + '번째 사진 삭제'} disabled={isLocked}
                            onClick={() => handleRemove(photo)}>
                            <X size={20} aria-hidden />
                        </Button>
                    </div>
                ))}
                {!isFull && <PhotoAddButton variant="tile" trigger={add} disabled={isLocked} busy={isPreparing}
                    invalid={!!error} errorId={errorId} onChange={handleSelection}/>}
            </div>
            {error && <p id={errorId} role="alert">{error}</p>}
        </div>
    )
}
