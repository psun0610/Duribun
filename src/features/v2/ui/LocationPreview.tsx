import { MapPin, Maximize2 } from 'lucide-react'

import type { Pin } from '../types'
import { useMap } from './hooks/useMap'
import { MapCredits, MapFailure } from './MapSurface'
import { Skeleton } from './Skeleton'
import mapStyles from './MapView.module.scss'
import styles from './Register.module.scss'

interface Props {
    location: Pin
    address: string
    live?: boolean
    sourceUrl?: string | null
    onExpand?: () => void
}

export const LocationPreview = ({ location, address, live=true, sourceUrl, onExpand }: Props) => {
    const map = useMap({mode:'home', region:'', pins:[], start:location})
    const {container, progress} = map
    return <div>
        <div className={styles.map} hidden={progress === 'failed'}>
            <div className={mapStyles.surface}>
                <div ref={container} className={mapStyles.canvas} role="img"
                    aria-label={address + ' 위치 지도'}/>
                {progress === 'loading' && <Skeleton variant="map"/>}
                <MapPin className={styles.marker} size={38} fill="currentColor" aria-hidden="true"/>
                {onExpand && <button type="button" aria-label="지도 확대하기" onClick={onExpand} className={styles.expand}>
                    <Maximize2 size={17} aria-hidden/>
                </button>}
                <MapCredits live={live} sourceUrl={sourceUrl}/>
            </div>
        </div>
        <MapFailure map={map}/>
    </div>
}
