import {copter} from './Copter'
import {memo,useLayoutEffect,useRef} from 'react'


type Strokes=number[][][]
type Light={x:number,y:number,at:number,phase:number,tone:number,dot:boolean}
const distance=(a:number[],b:number[])=>Math.hypot(b[0]-a[0],b[1]-a[1])
const unit=(n:number)=>Math.max(0,Math.min(1,n))
const tones=['#ffdd9d','#ffcf95','#ffbd9e','#ffaba4','#ffacba','#fbc3d0']

// Measure each stroke independently so pen lifts never draw a connecting line.
// Sample by distance rather than event count, including the end of every stroke.
function formation(lines:Strokes){
 const strokes=lines.filter(path=>path.length).map(path=>{
   const length=path.slice(1).reduce((n,p,i)=>n+distance(path[i],p),0)
   return {path,length}
 })
 const pitch=Math.max(6.4,strokes.reduce((n,s)=>n+s.length,0)/1200)
 const lights:Light[]=[]
 let cursor=0
 for(const {path,length} of strokes){
   const intervals=length<2?0:Math.max(1,Math.round(length/pitch))
   let segment=0,walked=0
   for(let k=0;k<=intervals;k++){
     const goal=intervals?length*k/intervals:0
     while(segment<path.length-2){
       const step=distance(path[segment],path[segment+1])
       if(walked+step>goal)break
       walked+=step
       segment++
     }
     const a=path[segment],b=path[segment+1]||a
     const t=unit((goal-walked)/(distance(a,b)||1))
     const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t
     const tone=Math.round((tones.length-1)*(.78*x/400+.22*y/240))
     lights.push({x,y,tone,at:cursor++,phase:lights.length*2.39996,dot:!intervals})
   }
   cursor+=3
 }
 return lights
}

// Cache a soft halo and a warm centre once per colour, not per frame.
function glow(colour:string){
 const tile=document.createElement('canvas')
 tile.width=tile.height=64
 const ctx=tile.getContext('2d')!
 const gradient=ctx.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#fff9df')
 gradient.addColorStop(.095,'#fff2cd')
 gradient.addColorStop(.175,colour)
 gradient.addColorStop(.195,colour+'c4')
 gradient.addColorStop(.24,colour+'4a')
 gradient.addColorStop(.46,colour+'1b')
 gradient.addColorStop(1,colour+'00')
 ctx.fillStyle=gradient
 ctx.fillRect(0,0,64,64)
 return tile
}
const stars=Array.from({length:39},(_,i)=>({
 x:(i*73+13*Math.sin(i*9)+21)%400,
 y:(i*31+11*Math.cos(i*7)+19)%260
}))

// Four beats: staggered side entries, crossover, a shared heart, then the original ink.
const pi=Math.PI
const ease=(x:number)=>{const t=unit(x);return t*t*(3-2*t)}
const mix=(x:number,y:number,t:number)=>x+(y-x)*t
const unfold=2380, duration=4040

// Space the lights by arc length so the cleft and tip aren't overexposed.
function heartArc(){
 const points=[{x:0,y:0,d:0}]
 for(let i=0;i<=256;i++){
   const t=pi*i/256
   const x=16*Math.sin(t)**3,y=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))
   const prev=points.at(-1)!
   points.push({x,y,d:i?prev.d+Math.hypot(x-prev.x,y-prev.y):0})
 }
 points.shift()
 return (u:number)=>{
   const d=u*points.at(-1)!.d
   const k=points.findIndex(p=>p.d>=d)
   const a=points[k-1]||points[0],b=points[k]||points.at(-1)!
   const t=unit((d-a.d)/(b.d-a.d||1))
   return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)-2.6}
 }
}
const arc=heartArc()
const wingSize=54
const fleet=Array.from({length:wingSize*2},(_,i)=>{
 const side=i<wingSize?1:-1
 const j=i%wingSize
 const lane=j%3-1,slot=Math.floor(j/3)
 const rank=slot/(wingSize/3-1)
 const p=arc((j+.5)/wingSize)
 return {side,lane,slot,rank,px:p.x*side,py:p.y,delay:55+rank*520+Math.abs(lane)*90,
         tone:side===1?4-lane:lane+1}
})
type Flyer=typeof fleet[number]

// The two formations start offscreen. Side and lane determine their approach
// altitude so that one squadron flies over the other before they bank inward.
function flight(b:Flyer,ms:number,w:number,h:number,scale:number){
 const {side,lane,px,py,delay,rank}=b
 const t=unit((ms-delay)/1320)
 const fly=ease((t-.34)/.66)
 const x=w*(.5+side*(-.60+1.18*t))
 const y=h*(.50-side*.21*Math.sin(pi*(t*1.65-.24))+.112*lane+.10*(rank-.5)+.023*Math.sin(b.slot*3.48+lane*2))
 const bow=Math.sin(fly*pi)
 const pulse=1+.065*Math.sin(pi*ease((ms-1880)/480))
 return {
   x:mix(x,w*.5+px*scale*pulse,fly)+side*bow*w*.095,
   y:mix(y,h*.49+py*scale*pulse,fly)+bow*lane*h*.09,
   t
 }
}

// Near aircraft bank across the foreground, then recede into their
// assigned slots. Their silhouettes stay small against the skyline.
function flyPast(ctx:CanvasRenderingContext2D,w:number,h:number,ms:number,scale:number,tiles:HTMLCanvasElement[]){
 // A pair of scouts echoes the two spectators. The rest appear further away.
 for(const s of [1,-1]){
     const slot=17
     const t=ms-(s===1?0:260)
     if(t<0)continue
     const b=fleet[s===1?slot:2*wingSize-1-slot]
     const approach=unit(t/1140)
     const sweep=ease((t-650)/1510)
     const turn=ease((t-475)/1450)
     const retreat=ease((t-580)/1540)
     const bend=Math.sin(pi*sweep)
     const pace=1-(1-approach)**1.8
     const x0=w*(.5+s*(-.59+pace*.485))
     const y0=h*(.59-.21*pace-s*(.063+.042*Math.sin(approach*pi)))
     const x=mix(x0,w*.5+b.px*scale,sweep)+s*bend*w*.074
     const y=mix(y0,h*.49+b.py*scale,sweep)+-s*h*bend*.052+Math.cos(t*.007)*1.6
     const distance=mix(.58,.44,pace)*(1-retreat)**1.18
     const size=Math.min(w/326,h/165)*distance
     const yaw=s*(.65+.36*pace+turn*1.43)
     const roll=s*(-.025+.16*(1-pace)-bend*.20+.024*Math.sin(ms*.006))
     const pitch=.34-.04*pace+.1*bend
     const warm=s===1
     if(size>.061)copter(ctx,x,y,size,yaw,pitch,roll,ms,warm,.4+retreat*.55)
     const r=Math.min(14,w*.037)
     light(ctx,tiles[s>0?4:1],x,y+size*10,r,ease((retreat-.42)/.52)*(1-ease((ms-2680)/300)))
 }
}
function light(ctx:CanvasRenderingContext2D,tile:HTMLCanvasElement,x:number,y:number,r:number,alpha:number){
 if(alpha<.012)return
 ctx.globalAlpha=unit(alpha)
 ctx.drawImage(tile,x-r,y-r,2*r,2*r)
}

// A low-detail quad sprite for distant performers. Its centre is the LED,
// so the aircraft can shrink away without shifting any stroke positions.
function aircraft(side:number){
 const tile=document.createElement('canvas')
 tile.width=80;tile.height=46
 const c=tile.getContext('2d')!
 c.translate(40,29)
 c.lineCap='round'
 c.strokeStyle='#c39577'
 c.lineWidth=4
 for(const x of [-22,22]){
   c.beginPath();c.moveTo(x,-13);c.lineTo(0,-7);c.stroke()
   c.fillStyle='#fff3d3'
   c.beginPath();c.ellipse(x,-15,15,3.4,side*.13,0,pi*2);c.fill()
   c.fillStyle=side>0?'#ffbb9b':'#ffe19e';c.fillRect(x-3,-10,6,6)
 }
 c.fillStyle='#fff1c7';c.beginPath();c.ellipse(0,-8,12,6,0,0,pi*2);c.fill()
 return tile
}
function distant(c:CanvasRenderingContext2D,plane:HTMLCanvasElement,x:number,y:number,r:number,alpha:number){
 if(alpha<.02||r<1.4)return
 c.globalAlpha=unit(alpha)
 c.drawImage(plane,x-r,y-r*.725,2*r,1.15*r)
}

function glint(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,power:number){
 if(power<.08)return
 ctx.globalAlpha=unit(power)
 ctx.fillStyle='#fff2ca'
 ctx.beginPath()
 ctx.moveTo(x,y-r)
 ctx.quadraticCurveTo(x+1,y-1,x+r*.72,y)
 ctx.quadraticCurveTo(x+1,y+1,x,y+r)
 ctx.quadraticCurveTo(x-1,y+1,x-r*.72,y)
 ctx.quadraticCurveTo(x-1,y-1,x,y-r)
 ctx.fill()
}

export const DroneSky=memo(function DroneSky({lines,sender}:{lines:Strokes,sender:string}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const canvas=ref.current,ctx=canvas?.getContext('2d')
   if(!canvas||!ctx)return
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
   const lights=formation(lines),sprites=tones.map(glow),pilots=[aircraft(1),aircraft(-1)]
   const last=lights.at(-1)?.at||1
   // Distribute departure points around the heart by bearing, then stagger
   // the finish in pen order. The source strokes themselves are never edited.
   const ink=lights.map((b,i)=>{
     const bearing=Math.atan2(b.y-120,Math.abs(b.x-200)+.1)
     const pos=unit(.49+bearing/pi*.86+.075*Math.sin(i*2.4))
     const k=(b.x<200?wingSize:0)+Math.round((wingSize-1)*pos)
     return {...b,source:fleet[k],arrival:unfold+630*b.at/last}
   })
   canvas.dataset.drones=String(lights.length)
   canvas.dataset.phase='rising'
   let raf=0,prior=-100,width=0,height=0,margin=0,origin=-1
   const size=()=>{
     const ratio=Math.max(2,Math.min(3,window.devicePixelRatio))
     const rect=canvas.getBoundingClientRect()
     const target=canvas.parentElement!.getBoundingClientRect()
     width=target.width;height=target.height; margin=(rect.width-width)/2
     canvas.width=Math.round(rect.width*ratio)
     canvas.height=Math.round(rect.height*ratio)
     ctx.setTransform(ratio,0,0,ratio,margin*ratio,12*ratio)
     ctx.globalCompositeOperation='source-over'
     prior=-100
   }
   const frame=(now:number)=>{
     raf=requestAnimationFrame(frame)
     if(!width||!height)return
     if(origin<0)origin=now
     const ms=reduced.matches ? duration+2500 : Math.max(0,now-origin),elapsed=ms-1190,formed=elapsed>=duration
     if(formed&&ms-prior<42)return
     prior=ms
     const beat=ms<1200?'closeup':elapsed<1180?'flyby':elapsed<unfold?'heart':formed?'ink':'unfold'
     if(canvas.dataset.beat!==beat)canvas.dataset.beat=beat
     if(formed&&canvas.dataset.phase!=='formed')canvas.dataset.phase='formed'
     ctx.clearRect(-margin,-12,width+margin*2,height+24)
     const base=Math.max(6,Math.min(14,width*.036))
     const scale=Math.min(width/48,height/35.6)
     if(elapsed<unfold+570){
       const leave=ease((elapsed-unfold)/560)
       const flash=Math.sin(pi*ease((elapsed-1850)/520))
       for(const b of fleet){
         if(elapsed<b.delay)continue
         const pos=flight(b,elapsed,width,height,scale)
         const {x,y,t}=pos
         const brightness=1-leave
         const tint=ease((t-.64)/.36)
         const sprite=sprites[b.tone]
         const r=base*(.57+t*.27+flash*.052)
         const head=b.slot===0
         if(t<.97){
           // Sample each past position along the actual curve to leave brief light trails.
           const length=head?5:2
           for(let j=length;j>=1;j--){
             const rear=flight(b,elapsed-j*(head?14:10),width,height,scale)
             light(ctx,sprite,rear.x,rear.y,r*.72,(head?.3:.125)*(1-j/(length+1))*(1-ease((t-.64)/.3)))
           }
         }
         if(t<.85&&head&&elapsed>120&&b.lane===0)copter(ctx,x,y,Math.min(width/385,1)*.21*(1-ease((t-.4)/.45)),b.side*(.44+1.7*t),.32,b.side*.15,elapsed,b.side===1,.65)
         if(!head)distant(ctx,pilots[b.side>0?0:1],x,y,base*(.42-.24*t),brightness*(.56-t*.47))
         light(ctx,sprite,x,y,r,brightness*(.83-.19*tint))
         if(tint>0)light(ctx,sprites[b.side>0?4:1],x,y,r,brightness*.88*tint)
         if(b.slot%9===1&&b.lane===0)glint(ctx,x,y,r*.62,flash*brightness)
       }
     }
     if(ms<3000)flyPast(ctx,width,height,ms,scale,sprites)
     if(elapsed<unfold)return
     for(const b of ink){
       const {phase,tone,dot,source,arrival}=b
       const age=elapsed-arrival
       if(age<0)break
       const t=unit(age/1030),f=ease(t)
       const curve=Math.sin(f*pi)
       const startX=width*.5+source.px*scale,startY=height*.49+source.py*scale
       const x=mix(startX,b.x*width/400,f)+curve*width*.023*Math.sin(phase)
       const y=mix(startY,b.y*height/240,f)-curve*height*(.11+.038*Math.cos(phase))
       const pulse=(.5+.5*Math.sin(age*.0025+phase))**7
       const shine=Math.exp(-(((age-1060)/156)**2))
       const radius=base*(dot?1.38:1)*(.57+.30*f+.07*pulse+.07*shine)
       const strength=ease(age/165)
       distant(ctx,pilots[source.side>0?0:1],x,y,base*(.16+.25*curve),strength*(.16+.65*curve))
       light(ctx,sprites[tone],x,y,radius,strength*(.81+.15*f+.04*pulse))
       if(t===1&&(dot||b.at%21===0))glint(ctx,x,y,radius*(.22+pulse*.35),.85*pulse+.35*shine)
     }
   }
   const observer=new ResizeObserver(size)
   observer.observe(canvas)
   size()
   raf=requestAnimationFrame(frame)
   return ()=>{observer.disconnect();cancelAnimationFrame(raf)}
 },[lines])
 return <>
   <svg className="droneNight" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden>
     {stars.map(({x,y},i)=><circle key={i} cx={x} cy={y} r={i%7===0?1.1:.65} fill="#ffedc3" opacity={.18+.09*(i%5)}/>)}
   </svg>
   <div className="ink droneStage">
     <canvas className="droneShow" ref={ref} role="img" aria-label={sender+'의 손그림 드론 쇼'} data-strokes={lines.length}/>
   </div>
 </>
})
