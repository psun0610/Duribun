import type { Place } from '../../types'
import detail from './Details.module.scss'
import memory from '../Memory.module.scss'
import { PetArt } from '../pet/PetArt'
import { Skeleton } from '../Skeleton'
import type { DayCardProps } from './types/day.types'
import { dayScene } from './utils/day.utils'
import s from './Diary.module.scss'

type SceneProps = Pick<DayCardProps,'session'> & {items:Place[]}

export function PlaceScene({place,session}: Pick<DayCardProps,'session'> & {place:Place}) {
    return <div className={memory.hero+' '+detail.preview}>
        <DayScene items={[place]} session={session}/>
    </div>
}

export const DayScene = ({items, session, resolving=true}: SceneProps & {resolving?:boolean}) => {
    const scene = dayScene(items,resolving)
    const {growth, pair} = session.state
    const pets = growth?.seat === 1 ? [growth.partner, growth] : [growth, growth?.partner]
    const shared = pair?.pet?.accepted ? pair.pet.species : 'hamster'
    return <span className={s.scene} data-scene={scene} aria-hidden="true">
        {scene === 'loading' ? <Skeleton variant="image"/> : <span className={s.canvas}>
            {pets.map((pet, side) => {
                const species = pet?.pet?.species ?? shared
                const smile = scene === 'play' || (scene === 'meal' ? side === 1 : side === 0)
                return <span key={side} className={s.character} data-species={species}>
                    <PetArt species={species} item={pet?.item} count={pet?.xp ?? 0}
                        portrait={smile ? 'smile' : 'open'} motion={false}/>
                </span>
            })}
        </span>}
    </span>
}
