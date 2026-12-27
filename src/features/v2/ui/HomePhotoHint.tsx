import { photoUrl } from '../types'
import type { FirstVisits } from './utils/firstState'
import { podium } from './utils/podium.utils'

// The browser can begin the most prominent image as soon as the authorized
// list arrives. Only hint an image the default panel will actually render.
export const HomePhotoHint = async ({visits}:{visits:Promise<FirstVisits|null>}) => {
    const page = await visits
    if (!page?.snapshot.ok || !page.snapshot.items?.length) return null
    const path = podium(page.snapshot.items,'restaurant').find(row=>row.place.thumbnail)?.place.thumbnail
    if (!path) return null
    return <link rel="preload" as="image" href={photoUrl(path,true)} fetchPriority="high"/>
}
