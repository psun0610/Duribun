import { Art } from './Art'
import { PlacePhoto } from './PlaceCard'
import { categories } from './const/journal.const'
import { formatVisitDay } from './utils/journal.utils'
import { placeName, shortRegion } from './utils/places.utils'
import type { PlaceSummaryProps } from './types/placeSummary.types'
import styles from './Journal.module.scss'
import pick from './PickRow.module.scss'
import memory from './Memory.module.scss'
import writer from './Writer.module.scss'

export const PlaceSummary = ({place,session,variant,ref,children}:PlaceSummaryProps) => {
    const {category,name,date,address} = place
    if (variant==='receipt') return <div className={memory.identity}>
        <Art category={category}/>
        <div><strong>{name}</strong><small>{formatVisitDay(date)}</small></div>
    </div>
    const photo = <PlacePhoto session={session} place={place}/>
    if (variant==='pick') return <div className={pick.identity}>
        <span className={styles.thumbnail}>{photo}</span>
        <span className={styles.summary}><b>{placeName(place)}</b><small>{address || shortRegion(place)} · {categories[category]}</small></span>
    </div>
    return <div ref={ref} className={writer.heading}>
        {photo}
        <div><small>{formatVisitDay(date)} {categories[category]}</small><strong>{name} 어땠어요?</strong></div>
        {children}
    </div>
}
