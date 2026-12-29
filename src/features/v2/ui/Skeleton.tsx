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

const Controls = ({count=3}:{count?:number}) => <span className={s.controls}>
    {Array.from({length:count},(_,i)=><i key={i}/>)}
</span>

const Heading = () => <i className={s.heading}/>
const Toolbar = () => <span className={s.toolbar}><i/><i/><i/></span>
const Action = () => <i className={s.button}/>
const Portrait = () => <i className={s.portrait}/>

const Rack = ({count=3}:{count?:number}) => <span className={s.rack}>
    {Array.from({length:count},(_,i)=><span key={i}><i/><i/></span>)}
</span>

const Wardrobe = () => <span className={s.wardrobe}>
    <Toolbar/>
    <span className={s.closetLayout}>
        <span className={s.stage}><Portrait/><Controls count={2}/></span>
        <span className={s.options}>
            <Heading/><Rack count={4}/>
            <Heading/><Controls/>
            <Heading/><Rack/>
        </span>
        <Controls count={2}/>
    </span>
</span>

const RankingList = () => <span className={s.rankRows}>
    <i className={s.winner}/><Lines/><List/>
</span>

const Podium = () => <span className={s.podium}>
    <Heading/><Controls/><span className={layout.album}><Tile/><Tile/><Tile/></span>
</span>

const Pick = () => <span className={layout.panels}>
    <span className={s.pick}><Heading/><Controls count={4}/><Row/><Action/></span>
    <span className={s.choices}><Heading/><List count={4}/></span>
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
        case 'home': return <span className={layout.app} data-journal-home>
            <span className={layout.title}><i className={s.brand}/><i className={s.pair}/></span>
            <span className={layout.panels}>
                <MapPanel/>
                <span><Podium/><Heading/><Album/></span>
            </span>
        </span>
        case 'atlas': return <span className={maps.atlas}>
            <span className={maps.frame}><i className={s.map}/></span>
            <span><Heading/><List/></span>
        </span>
        case 'wardrobe': return <Wardrobe/>
        case 'room': return <span className={s.room}>
            <Toolbar/><span className={s.interior}><Portrait/></span><Controls count={2}/>
        </span>
        case 'ranking': return <span className={s.ranking}>
            <Toolbar/><Controls/><Controls count={4}/><RankingList/>
        </span>
        case 'rankingList': return <RankingList/>
        case 'datePick': return <Pick/>
        case 'account': return <span className={s.account}>
            <Portrait/><Heading/><List count={4}/><List count={3}/>
        </span>
        case 'register': return <span className={s.find}>
            <Heading/><Lines/><Action/><Lines/><Action/><Action/>
        </span>
        case 'notebook': return <><Portrait/><Lines/><Rack/><Action/><Action/></>
        case 'couple': return <span className={s.couple}>
            <span><Portrait/><Portrait/></span><Heading/><Action/><Row/>
        </span>
        case 'guide': return <span className={s.guide}>
            <Toolbar/><Heading/><Lines/><i className={s.card}/><Action/>
        </span>
        case 'writer': return <span className={s.writer}>
            <Row/><Heading/><List count={4}/><Heading/><Controls/><Controls/><Heading/><Action/><Rack/>
        </span>
        case 'cover': return <MapPanel/>
        case 'album': return <Album/>
        case 'list': return <List/>
        case 'results': return <><Lines/><Lines/><Lines/></>
        case 'deck': return <><i className={s.card}/><Action/></>
        case 'location': return <span className={register.map}><i className={s.map}/></span>
        case 'detail': return <><Lines/><i className={s.photo}/><Row/><Action/></>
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
