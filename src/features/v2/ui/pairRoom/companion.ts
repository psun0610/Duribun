type XY={x:number,y:number}
const copy=({x,y}:XY)=>({x,y})
const distance=(a:XY,b:XY)=>Math.hypot(b.x-a.x,b.y-a.y)
export const affection=()=>Math.random()<.5?'hug':'kiss'
// Keep exactly one body length of the leader's travelled path, including corners.
export class Trail{
  points:XY[]
  elapsed=0
  constructor(public lead:number,from:XY,public gap:number){this.points=[copy(from)]}
  step(a:XY,b:XY,dt:number,walking:boolean){
    this.elapsed+=dt
    const ps=this.points
    if(distance(ps[ps.length-1],a)>.1)ps.push(copy(a))
    let left=this.gap
    for(let i=ps.length-1;i>0;i--){
      const p=ps[i],q=ps[i-1],l=distance(p,q)
      if(left<=l){
        ps.splice(0,i,{x:p.x+(q.x-p.x)*left/l,y:p.y+(q.y-p.y)*left/l})
        break
      }
      left-=l
    }
    const target=ps[0]
    if(this.elapsed<.16)return {moving:false,done:false}
    const l=distance(target,b)
    if(l<.65)return {moving:false,done:!walking}
    const ratio=Math.min(1,dt*this.gap*Math.min(4.4,1.65+1.25*l/this.gap)/l)
    const dx=target.x-b.x,dy=target.y-b.y
    const crossing=(a.x-b.x)*dx+(a.y-b.y)*dy>0&&l>this.gap*.32&&distance(a,b)<this.gap*1.12
    // A small sidestep when the leader doubles back.
    const arc=crossing?.58:0
    return {x:b.x+ratio*(dx-arc*dy),y:b.y+ratio*(dy+arc*dx),moving:true,done:!walking&&ratio===1&&!arc}
  }
}
