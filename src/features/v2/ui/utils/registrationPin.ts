import type { Pin } from '../../types'
import type { Saved, Session } from '../types/ui.types'
import type { PlaceChoice } from './registrationSteps'

export function directPin(choice:PlaceChoice,region:string,point?:Pin):Pin | undefined {
    if (!('address' in choice) || choice.resolved!==false || choice.address!==region || !point) return
    const {latitude,longitude}=point
    if (Number.isFinite(latitude) && latitude>=32 && latitude<=39 &&
        Number.isFinite(longitude) && longitude>=124 && longitude<=132.3) return {latitude,longitude}
}

// Never register again after receiving an id, including a lost update response.
export async function attachPin({api,check,save}:Pick<Session,'api'|'check'|'save'>,record:Saved,pin:Pin) {
    const result=check(await api.run('detail',{id:record.id,location:false}))
    if (!result.ok) return false
    const place=result.place
    if (!place || place.id!==record.id || place.kind!==record.kind || place.providerId || place.live ||
        !Number.isSafeInteger(place.version) || place.version<0) return false
    if (place.latitude!=null || place.longitude!=null) {
        return place.latitude===pin.latitude && place.longitude===pin.longitude
    }
    const update=await save('updatePlace',{id:record.id,version:place.version,pin})
    return update.ok
}
