const slot='duribun.pending-pair'
export const inviteURL=(code:string)=>new URL('/pair-invite#couple='+encodeURIComponent(code),location.origin).href

// Keep the code out of login redirects and server request URLs.
export function keepInvite(code:string) {
    if(!/^[A-Z0-9]{6}$/.test(code)) return false
    try{sessionStorage.setItem(slot,JSON.stringify({code,expiry:Date.now()+15*60*1000}));return true}
    catch{return false}
}
export function pendingInvite() {
    try{
        const raw=sessionStorage.getItem(slot)
        if(!raw) return
        const saved=JSON.parse(raw)
        if(saved.expiry>Date.now() && /^[A-Z0-9]{6}$/.test(saved.code)) return String(saved.code)
        sessionStorage.removeItem(slot)
    } catch{return}
}
export function clearInvite() {
    try{sessionStorage.removeItem(slot)}catch{return}
}
