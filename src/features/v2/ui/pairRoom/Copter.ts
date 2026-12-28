// The foreground craft share the rounded forms and warm linework of the picnic.
// The arms, motor caps, runners and propeller hubs turn together in 3D.
type Vec=[number,number,number]
type Point={x:number,y:number,z:number}
const pi=Math.PI
export function copter(c:CanvasRenderingContext2D,x:number,y:number,size:number,
  yaw:number,pitch:number,roll:number,time:number,warm:boolean,power:number){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
 const project=([a,b,z]:Vec):Point=>{
   const u=a*cy+z*sy,v=z*cy-a*sy,l=b*sp+v*cp
   const k=256/(256-l)
   return {x:u*k,y:(v*sp-b*cp)*k,z:l}
 }
 const rim='#673f36',cream='#fff0ce',shade='#edc596',milk='#fff9e6'
 const trim=warm?'#f69a86':'#f8c166'
 const lamp=warm?'#ffb4ad':'#ffdc8d'
 c.save()
 c.translate(x,y);c.rotate(roll);c.scale(size,size)
 c.globalCompositeOperation='source-over'
 c.lineJoin='round';c.lineCap='round';c.globalAlpha=1
 function line(a:Point,b:Point,color:string,w:number){
   c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
   c.lineWidth=w;c.strokeStyle=color;c.stroke()
 }
 function oval(p:Point,w:number,h:number,color:string,border=0,tilt=0){
   c.fillStyle=color;c.beginPath();c.ellipse(p.x,p.y,w,h,tilt,0,pi*2);c.fill()
   if(border){c.lineWidth=border;c.strokeStyle=rim;c.stroke()}
 }
 const motors=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j],k)=>{
   const at=(h:number)=>project([i*30,h,j*22])
   return {i,j,k,at,hub:at(13),arm:at(4)}
 }).sort((a,b)=>a.arm.z-b.arm.z)
 function rotor(m:typeof motors[number]){
   const {arm,hub,i,j,k,at}=m
   const root=project([i*9,0,j*6])
   line(root,arm,rim,7)
   line(root,arm,cream,3.7)
   line(at(6),hub,rim,4)
   oval(at(4),5.7,5,trim,1.85)
   oval(at(6),3.8,1.8,cream)
   // Painted blades with short swept arcs. A fine translucent rim shows
   // the fast rotation even when the physical blade angle is undersampled.
   const r=16.3*(1+hub.z*.003)
   c.save();c.translate(hub.x,hub.y)
   c.scale(r,r*Math.max(.19,Math.abs(sp)))
   c.rotate(time*.035*i*j+k*1.271)
   c.fillStyle='#fff0c640';c.strokeStyle='#ffeace77';c.lineWidth=.085
   c.beginPath();c.arc(0,0,1,0,2*pi);c.fill();c.stroke()
   for(let a=0;a<2;a++){
     c.rotate(pi)
     c.lineWidth=.16;c.strokeStyle='#fff1cfba'
     c.beginPath();c.arc(0,0,.94,.23,1.42);c.stroke()
     c.fillStyle='#ffe8c2'
     c.beginPath();c.moveTo(0,-.11);c.quadraticCurveTo(.92,-.54,.98,-.12)
     c.quadraticCurveTo(.9,.27,0,.13);c.fill()
   }
   c.restore()
   oval(hub,3.3,2.6,milk,1.4)
 }
 for(const m of motors)if(m.arm.z<0)rotor(m)
 for(const s of [-1,1]){
   const foot=(z:number)=>project([s*14,-15,z])
   const a=foot(-11),b=foot(11)
   for(const [color,w] of [[rim,5.4],[shade,2.3]] as const){
     line(project([s*9,-2,2]),foot(0),color,w)
     line(a,b,color,w)
   }
 }
 // The small glowing pendant is the same lamp which becomes a dot in the sky.
 const bulb=project([0,-11,0])
 oval(bulb,9.4,7.8,lamp,2)
 oval(bulb,6.8,5.9,'#fff7ca')
 const middle=project([0,1,0])
 oval(middle,19,12,shade,2.35)
 oval(project([0,3,0]),17.6,9.9,cream)
 oval(project([0,7,0]),13.5,6.3,trim,1.55)
 oval(project([-3,10,0]),6.8,1.5,'#fff9ddaf',0,-.1)
 for(const m of motors)if(m.arm.z>=0)rotor(m)
 // A tiny heart on the nose turns away with the fuselage.
 const mark=project([0,2,10])
 if(cy>.12){
   c.save();c.translate(mark.x,mark.y);c.scale(Math.sqrt(cy),1)
   c.fillStyle='#da5b70'
   c.beginPath();c.moveTo(0,5);c.bezierCurveTo(-11,-2,-4,-7,0,-3)
   c.bezierCurveTo(4,-7,11,-2,0,5);c.fill()
   c.restore()
 }
 const halo=c.createRadialGradient(bulb.x,bulb.y,2,bulb.x,bulb.y,17+power*7)
 halo.addColorStop(0,'#fff1cda0');halo.addColorStop(.32,lamp+'55');halo.addColorStop(1,lamp+'00')
 c.fillStyle=halo;c.fillRect(bulb.x-26,bulb.y-26,52,52)
 c.restore()
}
