export function movePhoto<T>(items:T[],from:number,to:number){
    if (from===to || Math.min(from,to)<0 || Math.max(from,to)>=items.length) return items
    const next=items.slice()
    next.splice(to,0,...next.splice(from,1))
    return next
}
