export function companionParticle(name:string) {
    const last=name.trim().slice(-1).charCodeAt(0)
    return last>=0xac00 && last<=0xd7a3 && (last-0xac00)%28!==0 ? '과' : '와'
}
