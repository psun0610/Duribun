export type Gender = 'female' | 'male'
export type Tint = 'pink' | 'blue'
export type Preferences = {gender:Gender|null; tint:null}
export type ReviewStyle = Preferences & {self:Tint; partner:Tint}

export function validPreferences(value:unknown):value is Preferences {
    if (!value || typeof value!=='object' || !('gender' in value) || !('tint' in value)) return false
    const {gender,tint}=value
    return Object.keys(value).length===2 && (gender===null || gender==='female' || gender==='male') &&
        tint===null
}
