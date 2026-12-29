import { Button } from '@/components/ui/Button'
import { MapPin, Maximize2 } from 'lucide-react'

import type { Pin } from '../types'
import { useMap } from './hooks/useMap'
import { MapFailure, MapSurface } from './MapSurface'
import styles from './Register.module.scss'

interface Props {
    location: Pin
    address: string
    live?: boolean
    sourceUrl?: string | null
    onExpand?: () => void
}

export const LocationPreview = ({ location, address, live=true, sourceUrl, onExpand }: Props) => {
    const map = useMap({mode:'preview', region:'', pins:[], start:location})
    const {progress} = map
    return <div>
        <div className={styles.map} hidden={progress === 'failed'}>
            <MapSurface map={map} preview={{address,live,sourceUrl}}>
                <span className={styles.marker} data-lng={location.longitude} data-lat={location.latitude} aria-hidden>
                    <MapPin size={36} fill="currentColor"/>
                </span>
                {onExpand && <Button variant="neutral" type="button" aria-label="지도 확대하기" onClick={onExpand} className={styles.expand}>
                    <Maximize2 size={17} aria-hidden/>
                </Button>}
            </MapSurface>
        </div>
        <MapFailure map={map}/>
    </div>
}
