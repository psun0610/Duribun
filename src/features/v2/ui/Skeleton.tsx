import type { SkeletonProps } from './types/skeleton.types'
import { copy } from './const/journal.const'
import layout from './Journal.module.scss'
import maps from './MapView.module.scss'
import register from './Register.module.scss'
import s from './Skeleton.module.scss'

const Lines = () => <span className={s.lines}><i/><i/></span>

const Row = () => <span className={s.row}><i/><Lines/></span>

const List = ({count=3}:{count?:number}) => <>{Array.from({length:count},(_,i)=><Row key={i}/>)}</>

const Tile = () => <span className={s.tile}><i/><Lines/></span>

const Album = () => <span className={layout.album}>
    <Tile/><Tile/><Tile/><Tile/><Tile/><Tile/>
</span>

const Heading = () => <i className={s.heading}/>
const Action = () => <i className={s.button}/>
const Portrait = () => <i className={s.portrait}/>

const Caption = () => <span className={s.caption}><Lines/><i/></span>
const RankingList = () => <span className={s.rankRows}>
    <i className={s.winner}/><Lines/><List/>
</span>

const PickRows = () => <span className={s.pickRows}>
    {Array.from({length:6},(_,i)=><span key={i} className={s.row}><i/><Lines/><i/></span>)}
</span>

export const PLACE_LOADING = '장소 불러오는 중'

export const PlaceSkeleton = ({field}:{field:'name'|'region'|'date'|'meta'}) =>
    field === 'meta' ? <><PlaceSkeleton field="region"/>&ensp;<PlaceSkeleton field="date"/></> :
        <i className={s.field} aria-hidden="true" data-skeleton={'place-' + field}/>

const MapPanel = () => <span className={maps.home}>
    <span className={maps.cover}><i className={s.map}/></span>
</span>

const Shape = ({variant}:SkeletonProps) => {
    switch (variant) {
        case 'rankingList': return <RankingList/>
        case 'pickRows': return <PickRows/>
        case 'pickPhotos': return <i className={s.pickPhoto}/>
        case 'couple': return <span className={s.couple}>
            <span><Portrait/><Portrait/></span><Heading/><Action/><Row/>
        </span>
        case 'recordBody': return <span className={s.stack}><Caption/><Lines/><Lines/></span>
        case 'friendList': return <span className={s.stack}>
            <Heading/><List/>
        </span>
        case 'cover': return <MapPanel/>
        case 'album': return <Album/>
        case 'list': return <List/>
        case 'results': return <><Lines/><Lines/><Lines/></>
        case 'deck': return <><i className={s.card}/><Action/></>
        case 'location': return <span className={register.map}><i className={s.map}/></span>
        case 'receipt': return <><Row/><Action/></>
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
