import type { PastVisit, Photo, Place } from '../../types'
import { coverFirst } from './coverFirst'

type Owner = Pick<Place,'id'|'version'|'thumbnail'> & {photos:Photo[]}
export type VenueAlbum = {
    photos:Photo[]
    owners:Map<string,Owner>
    visits:Map<string,Photo[]>
}

// The server provides visits newest first, with unknown dates last.
// Keep cover and manual ordering local to each visit.
export function venueAlbum(place:Place):VenueAlbum {
    const album:VenueAlbum={photos:[],owners:new Map(),visits:new Map()}
    const visits:PastVisit[]=place.visits?.some(v=>v.id===place.id) ? place.visits : [place]
    for(const entry of visits){
        const visit=entry.id===place.id?place:entry
        if(visit.version==null || !visit.photos?.length)continue
        const visible=coverFirst(visit.photos,visit.photos.find(p=>p.path===visit.thumbnail)?.id)
        const owner:Owner={id:visit.id,thumbnail:visit.thumbnail??null,version:visit.version,photos:[]}
        for(const photo of visible){
            if(album.owners.has(photo.id))continue
            album.owners.set(photo.id,owner)
            owner.photos.push(photo)
            album.photos.push(photo)
        }
        album.visits.set(visit.id,owner.photos)
    }
    return album
}

export function visitTiles(photos:Photo[],capacity:number) {
    return photos.slice(0,capacity).map((photo,index)=>({photo,more:index===capacity-1?photos.length-capacity:0}))
}
