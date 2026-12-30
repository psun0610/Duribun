import { Skeleton as Bone } from '@/components/ui/Skeleton'
import type { SkeletonProps } from './types/skeleton.types'
import { copy } from './const/journal.const'
import layout from './Journal.module.scss'
import maps from './MapView.module.scss'
import register from './Register.module.scss'
import s from './Skeleton.module.scss'

const Lines = () => <span className={s.lines}><Bone/><Bone/></span>

const Row = () => <span className={s.row}><Bone/><Lines/></span>

const List = ({count=3}:{count?:number}) => <>{Array.from({length:count},(_,i)=><Row key={i}/>)}</>

const Tile = () => <span className={s.tile}><Bone/><Lines/></span>

const Album = () => <span className={layout.album}>
    <Tile/><Tile/><Tile/><Tile/><Tile/><Tile/>
</span>

const Heading = () => <Bone className={s.heading}/>
const Action = () => <Bone className={s.button}/>
const Portrait = () => <Bone className={s.portrait}/>

const Caption = () => <span className={s.caption}><Lines/><Bone/></span>
const RankingList = () => <span className={s.rankRows}>
    <Bone className={s.winner}/><Lines/><List/>
</span>

const PickRows = () => <span className={s.pickRows}>
    {Array.from({length:6},(_,i)=><span key={i} className={s.row}><Bone/><Lines/><Bone/><Bone/></span>)}
</span>

export const PLACE_LOADING = '장소 불러오는 중'

export const PlaceSkeleton = ({field}:{field:'name'|'region'|'date'|'meta'}) =>
    field === 'meta' ? <><PlaceSkeleton field="region"/>&ensp;<PlaceSkeleton field="date"/></> :
        <Bone className={s.field} aria-hidden="true" part={'place-' + field}/>

const MapPanel = () => <span className={maps.home}>
    <span className={maps.cover}><Bone className={s.map}/></span>
</span>

const Shape = ({variant}:SkeletonProps) => {
    switch (variant) {
        case 'footprints': return <>{[0,1,2].map(i=><span key={i} className={maps.loadingRow}>
            <Bone className={maps.thumb}/><span className={s.lines}><Bone/><Bone/><Bone/><Bone/></span>
        </span>)}</>
        case 'rankingList': return <RankingList/>
        case 'pickRows': return <PickRows/>
        case 'pickPhotos': return <Bone className={s.pickPhoto}/>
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
        case 'deck': return <><Bone className={s.card}/><Action/></>
        case 'location': return <span className={register.map}><Bone className={s.map}/></span>
        case 'receipt': return <><Row/><Action/></>
    }
}

export const Skeleton = ({variant, label}:SkeletonProps) => {
    if (variant === 'image') return <Bone part="image" className={s.image}/>
    if (variant === 'map') return <Bone part="map" className={s.map} label={label ?? '지도 불러오는 중'}/>
    return <span data-skeleton={variant} className={s.placeholder} role="status">
        <span className={layout.sr}>{label ?? copy.loading}</span>
        {variant === 'action' ? <Bone className={s.action}/> :
            <span className={s.shapes} aria-hidden="true"><Shape variant={variant}/></span>}
    </span>
}
