import type { SkeletonProps } from './types/skeleton.types'
import { copy } from './const/journal.const'
import layout from './Journal.module.scss'
import maps from './MapView.module.scss'
import register from './Register.module.scss'
import s from './Skeleton.module.scss'

const Lines = () => <span className={s.lines}><i/><i/></span>

const Row = () => <span className={s.row}><i/><Lines/></span>

const List = () => <><Row/><Row/><Row/></>

const Tile = () => <span className={s.tile}><i/><Lines/></span>

const Album = () => <span className={layout.album}>
    <Tile/><Tile/><Tile/><Tile/><Tile/><Tile/>
</span>

export const PLACE_LOADING = '장소 불러오는 중'

export const PlaceSkeleton = ({field}:{field:'name'|'region'|'date'|'meta'}) =>
    field === 'meta' ? <><PlaceSkeleton field="region"/>&ensp;<PlaceSkeleton field="date"/></> :
        <i className={s.field} aria-hidden="true" data-skeleton={'place-' + field}/>

const MapPanel = () => <span className={maps.home}>
    <span className={maps.cover}><i className={s.map}/></span>
    <span className={s.mapStop}><Row/></span>
</span>

const Shape = ({variant}:SkeletonProps) => {
    switch (variant) {
        case 'home': return <span className={layout.app}>
            <span className={layout.title}><i className={s.brand}/><i className={s.pair}/></span>
            <span className={layout.panels}>
                <MapPanel/>
                <span><i className={s.heading}/><Album/></span>
            </span>
        </span>
        case 'atlas': return <span className={maps.atlas}>
            <span className={maps.frame}><i className={s.map}/></span>
            <span><i className={s.heading}/><List/></span>
        </span>
        case 'cover': return <MapPanel/>
        case 'album': return <Album/>
        case 'list': return <List/>
        case 'results': return <><Lines/><Lines/><Lines/></>
        case 'deck': return <><i className={s.card}/><i className={s.button}/></>
        case 'location': return <span className={register.map}><i className={s.map}/></span>
        case 'detail': return <><Lines/><i className={s.photo}/><Row/><i className={s.button}/></>
        case 'receipt': return <><Row/><i className={s.button}/></>
    }
}

export const Skeleton = ({variant, label}:SkeletonProps) => {
    if (variant === 'image') return <i data-skeleton="image" className={s.image} aria-hidden="true"/>
    if (variant === 'map') return <i data-skeleton="map" className={s.map} role="progressbar"
        aria-label={label ?? '지도 불러오는 중'}/>
    return <span data-skeleton={variant} className={s.placeholder} role="status">
        <span className={layout.sr}>{label ?? copy.loading}</span>
        {variant === 'action' ? <i className={s.action} aria-hidden="true"/> :
            <span className={s.shapes} aria-hidden="true"><Shape variant={variant}/></span>}
    </span>
}
