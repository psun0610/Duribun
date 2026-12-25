import { MapPin } from 'lucide-react'

import type { LocationMatch } from '../types'
import { useMap } from './hooks/useMap'
import { MapCredits, MapFailure } from './MapSurface'
import mapStyles from './MapView.module.scss'
import styles from './Register.module.scss'

export const LocationPreview = ({ location }: { location: LocationMatch }) => {
    // Non-interactive camera, centred on the same verified point used for saving.
    const map = useMap({mode:'home', region:'', pins:[], start:location})
    const {container, progress} = map
    return <div>
        <div className={styles.map} hidden={progress === 'failed'}>
            <div className={mapStyles.surface}>
                <div ref={container} className={mapStyles.canvas} role="img"
                    aria-label={location.address + ' 위치 지도'}/>
                <MapPin className={styles.marker} size={38} fill="currentColor" aria-hidden="true"/>
                {progress === 'loading' && <span className={mapStyles.loading}
                    aria-label="지도 불러오는 중" role="progressbar"><i/></span>}
                <MapCredits/>
            </div>
        </div>
        <MapFailure map={map}/>
    </div>
}
