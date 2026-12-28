import {useId} from 'react'

const W=360,H=560
// Work from the lower outer corner. Reflect the two free corners across
// the crease, then bow the moving edge to model slack in the paper.
export function paperShape(p:number,forward:boolean,bend:number){
 const lift=Math.sin(Math.PI*p)
 const span=lift*W*bend
 const top=W*(1-p)+span
 const bottom=W*(1-p)-span
 const slope=(top-bottom)/H
 const bow=lift*W*.047
 const edge=(t:number)=>top+(bottom-top)*t+4*t*(1-t)*bow
 const point=(x:number,y:number)=>[(forward?x:W-x)/W*100+'%',y/H*100+'%'].join(' ')
 const mask=[point(0,0),...Array.from({length:23},(_,i)=>point(edge(i/22),H*i/22)),point(0,H)]
 const reflect=(x:number,y:number)=>{
   const rise=(W-x)*2/(1+slope*slope)
   return [W-rise,y-rise*slope]
 }
 const [tx,ty]=reflect(top,0),[bx,by]=reflect(bottom,H)
 const hinge='M'+top+' 0Q'+(edge(.5)+bow)+' '+H*.5+' '+bottom+' '+H
 const back=hinge+' Q'+(bottom+(bx-bottom)*.47)+' '+(H+(by-H)*.58-14*lift)+' '+bx+' '+by+
   ' Q'+((bx+tx)*.5+lift*21)+' '+((by+ty)*.5)+' '+tx+' '+ty+
   ' Q'+((tx+top)*.5)+' '+(ty*.13)+' '+top+' 0Z'
 return {clipPath:'polygon('+mask.join(',')+')',top,bottom,bow,lift,back,hinge,forward,slope}
}
export function Curl({shape}:{shape:ReturnType<typeof paperShape>}){
 const uid='sheet'+useId().replace(/[^a-z0-9]/gi,'')
 const {top,bow,lift,back,hinge,forward,slope}=shape
 const rim=20+lift*86
 const paint=(id:string)=>'url(#'+uid+id+')'
 return <svg className="sheetCurl" viewBox={'0 0 '+W+' '+H} preserveAspectRatio="none" aria-hidden="true">
   <defs>
    <linearGradient id={uid+'paper'} gradientUnits="userSpaceOnUse" x1={top+bow} y1="0" x2={top+bow-rim} y2={-rim*slope}>
      <stop stopColor="#ccae84"/><stop offset=".11" stopColor="#f1dbb7"/>
      <stop offset=".38" stopColor="#fffdf2"/><stop offset=".58" stopColor="#fff9e7"/>
      <stop offset="1" stopColor="#f1e2c8"/>
    </linearGradient>
    <pattern id={uid+'grain'} width="4" height="4" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r=".65" fill="#996737" opacity=".15"/>
    </pattern>
    <pattern id={uid+'transfer'} width="34" height="34" patternUnits="userSpaceOnUse"
       patternTransform={'translate('+bxOffset(shape)+' 14) rotate('+(-Math.atan(slope)*360/Math.PI)+')'}>
      <path d="M0 34V0H34" stroke="#ab855e" opacity=".17" strokeWidth="1.3" fill="none"/>
    </pattern>
   </defs>
   <g transform={forward?undefined:'translate(360 0) scale(-1 1)'}>
    {[1,.7,.42,.18].map(n=><path key={n} d={hinge} fill="none" stroke="#744327" opacity={lift*.085} strokeWidth={n*55*lift}/>)}
    <path d={back} transform={'translate('+(-6*lift)+' '+(9*lift)+')'} fill="#724322" opacity={lift*.14}/>
    <path d={back} fill={paint('paper')} stroke="#c4a478" strokeWidth=".65"/>
    <path d={back} fill={paint('grain')}/>
    <path d={back} fill={paint('transfer')} opacity={lift*.73}/>
    <path d={hinge} fill="none" stroke="#fffbef" opacity=".8" strokeWidth="1.45"/>
   </g>
 </svg>
}
function bxOffset(s:ReturnType<typeof paperShape>){
 return 2*s.bottom-W
}
