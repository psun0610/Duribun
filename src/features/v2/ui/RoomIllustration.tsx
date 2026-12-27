import s from './CareRoom.module.scss'

export function RoomIllustration({night}:{night:boolean}) {
return <svg viewBox="0 0 420 756" preserveAspectRatio="none" className={s.roomArt} aria-hidden>
<defs>
  <linearGradient id="sun" x2="0" y2="1"><stop stopColor="#fff3da"/><stop offset="1" stopColor="#f8debb"/></linearGradient>
  <linearGradient id="sky" x2="0" y2="1"><stop stopColor={night?'#373f74':'#9fddf5'}/><stop offset="1" stopColor={night?'#9c9abd':'#ffffe5'}/></linearGradient>
  <radialGradient id="halo"><stop stopColor="#fff796" stopOpacity=".9"/><stop offset="1" stopColor="#ffc777" stopOpacity="0"/></radialGradient>
  <pattern id="paper" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M2 4l2-2m12 16 2-2" stroke="#e0b585" strokeWidth="2.6" strokeLinecap="round" opacity=".34"/></pattern>
  <pattern id="gingham" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#ffecdb"/><path d="M4 0v14M0 4h14" stroke="#ffb08e" strokeWidth="6" opacity=".53"/></pattern>
  <clipPath id="view"><rect x="34" y="30" width="180" height="132" rx="10"/></clipPath>
  <g id="bloom" fill="#fffcf0">{[0,72,144,216,288].map(a=><ellipse key={a} rx="3.2" ry="4.6" transform={'rotate('+a+') translate(0 -4.5)'}/>)}<circle r="3.6" fill="#ffb83f"/></g>
  <path id="leaf" d="M0 0C-26-2-24-32-20-32Q7-29 0 0"/>
  <path id="star" d="M0-7Q0 0 6 0Q0 0 0 7Q0 0-6 0Q0 0 0-7" fill="#fff9ca" stroke="#fff6c9" strokeWidth="2"/>

  <pattern id="floor" width="610" height="224" patternUnits="userSpaceOnUse">
    <rect width="610" height="224" fill="#efbf91"/>
    <g stroke="#e4ac79" strokeWidth="2" fill="none">
      <path d="M0 1h610M0 57h610M0 113h610M0 169h610M45 0l-9 57m248-57v56M505 0l16 57M121 57l-6 56M415 57l9 56M236 113l-2 56m313-56 16 56M71 168l-8 56M374 168l6 56"/>
      <path d="M0 4h610M0 60h610M0 116h610M0 172h610" stroke="#ffd5a8"/>
      <path strokeLinecap="round" opacity=".64" d="M8 130h37m-11 7h22m312-13h47M13 32h26m-15 5h44m218 45h63m7-15h23M410 202h48m-52 6h20M164 15h55m274 130h39"/>
    </g>
  </pattern>
  <g id="artPrint" stroke="#d79865" strokeWidth="2.5">
   <rect x="-41" y="-40" width="82" height="83" rx="6" fill="#edbc8b"/>
   <rect x="-34" y="-33" width="68" height="68" rx="3" fill="#fff9e8" stroke="none"/>
   <use href="#bloom" transform="scale(2.65)" stroke="#efaa76" strokeWidth=".45"/>
  </g>
  <g id="bench" strokeLinejoin="round" strokeWidth="3">
    <ellipse cx="0" cy="82" rx="130" ry="13" fill="#ba7c53" opacity=".3"/>
    <path d="M-88 36l-5 46h14l9-46M88 36l5 46H79l-9-46" fill="#cc845a" stroke="#b9764f"/>
    <rect x="-111" y="-46" width="222" height="87" rx="28" fill="#8cb9a0" stroke="#6c9d87"/>
    <rect x="-117" y="15" width="234" height="46" rx="18" fill="#8ac5b0" stroke="#6c9d87"/>
    <rect x="-96" y="6" width="192" height="32" rx="15" fill="#cceccc" stroke="#6da28a"/>
    <rect x="-121" y="-15" width="35" height="67" rx="16" fill="#a9dcbc" stroke="#6c9d87"/>
    <rect x="86" y="-15" width="35" height="67" rx="16" fill="#a9dcbc" stroke="#6c9d87"/>
    <rect x="-74" y="-49" width="68" height="61" rx="14" fill="url(#gingham)" stroke="#dc9472" transform="rotate(-10 -40 -20)"/>
    <rect x="7" y="-38" width="62" height="52" rx="14" fill="#ffdf89" stroke="#e9ac5c" transform="rotate(8 32 -15)"/>
    <use href="#bloom" x="40" y="-10" transform="scale(1.1)"/>
  </g>
</defs>

<g className={s.wall}>
 <rect x="-2000" y="-160" width="4420" height="520" fill="url(#sun)"/>
 <rect x="-2000" y="-160" width="4420" height="508" fill="url(#paper)"/>
 <rect x="-2000" y="336" width="4420" height="16" fill="#fff8e7"/>
 <rect x="-2000" y="350" width="4420" height="690" fill="url(#floor)"/>
 <rect x="-2000" y="350" width="4420" height="47" fill="#efbf91"/>
 <path d="M-2000 353H2420M-2000 374H2420M0 353l-10 21m228-21 3 21m-149 0-10 30m225-30 21 30m187-51 20 21m-787-21-25 21" fill="none" stroke="#e4ac79" strokeWidth="2"/>
 <path d="M-2000 377H2420" stroke="#ffd5a8" strokeWidth="2"/>
 <use href="#artPrint" transform="translate(-155 177) scale(1.12)"/>
 <use href="#bench" transform="translate(-181 317)"/>
 <use href="#artPrint" transform="translate(629 154) scale(.94)"/>
 <use href="#artPrint" transform="translate(718 168) scale(.79)"/>
</g>
<g transform="translate(0 142)">
<g id="window4" transform="translate(-2 -34) scale(1.07 1.12)">
<g className={s.wall}>
 <rect x="24" y="24" width="201" height="155" rx="16" fill="#daab77" opacity=".4"/><rect x="23" y="18" width="202" height="153" rx="15" fill="#fffcf1" stroke="#d6a274" strokeWidth="2.6"/>
 <rect x="31" y="26" width="186" height="138" rx="10" fill="#d6a274"/>
</g>
<g clipPath="url(#view)">
 <rect x="30" y="25" width="190" height="148" fill="url(#sky)"/>
 {night?<g><path d="M93 45a17 17 0 1 0 23 22q-26 3-23-22" fill="#ffe29c"/><use href="#star" x="83" y="80"/><use href="#star" x="158" y="80"/><use href="#star" x="152" y="49"/></g>:
 <g className={s.clouds} fill="#fffef5"><path d="M60 72q1-10 11-10 7-25 26-9 9-1 12 8 12-3 14 11zM138 92q1-15 17-13 11-20 24-3 12-2 14 9 10-2 14 7z"/>
 <path d="M137 53q6-4 11 3 5-7 11-5m-3 12q4-3 7 2 5-6 8-4" stroke="#7da1b2" strokeWidth="2" fill="none" strokeLinecap="round"/></g>}
 <g className={s.land}>
  <path d="M22 130Q82 83 151 128Q214 82 231 114V177H22Z" fill="#98c9ae"/><path d="M28 129Q70 93 125 139Q175 107 238 131V175H28Z" fill="#b9d984"/>
  <path d="M98 121h28v25H98z" fill="#fff7dc"/><path d="m94 121 18-16 18 16z" fill="#e69278"/><path d="M111 127h7v12h-7z" fill="#ba815a"/>
  <path d="M25 149q9-32 30-16 18-21 39 8 12-7 22 5 27-18 39-6 19-39 47-16 30-10 33 27v31H30z" fill="#80bb76"/>
 </g>
</g>
<g className={s.furniture} strokeLinecap="round" strokeLinejoin="round">
 <path d="M34 99h180M124 29v134" stroke="#fffbeb" strokeWidth="7"/>
 <rect x="17" y="160" width="213" height="12" rx="5" fill="#fff6e3" stroke="#d69c69" strokeWidth="2"/>
 <path d="M13 11h220" stroke="#bd8061" strokeWidth="5"/><g fill="#c18963"><circle cx="13" cy="11" r="5"/><circle cx="233" cy="11" r="5"/></g>
 {[0,1].map(i=><g key={i} transform={i?'translate(246 0) scale(-1 1)':''}>
  <path d="M20 11q7-9 14 0 6-9 13 0 8-10 15 0 7-9 15 0Q73 61 42 105q14 35 9 73-14-3-25 3l-18-3Q5 137 22 104Q8 70 20 11Z" fill="url(#gingham)" stroke="#da9473" strokeWidth="2"/>
  <path d="M34 20q-3 47-4 76m26-76q-5 45-20 78m-2 18q3 16 2 52" stroke="#dc906e" strokeWidth="3" opacity=".54" fill="none"/>
  <rect x="17" y="100" width="31" height="10" rx="5" fill="#ffdf85" stroke="#cb8968" strokeWidth="2"/>
 </g>)}

</g></g>
<g className={s.furniture} strokeLinecap="round" strokeLinejoin="round">
 <g transform="translate(259 20) rotate(6)">
  <path d="M4 19 25 1l22 18" stroke="#be8b63" strokeWidth="2" fill="none"/><circle cx="25" cy="1" r="3" fill="#a27553"/>
  <rect x="-1" y="16" width="53" height="54" rx="5" fill="#cca079"/>
  <rect x="-1" y="13" width="53" height="54" rx="5" fill="#e9ac70" stroke="#c88b5d" strokeWidth="2"/>
  <rect x="5" y="19" width="41" height="42" rx="2" fill="#fff7de"/><path d="M25 53C-3 35 15 21 25 33C35 21 53 35 25 53Z" fill="#ff92a7"/>
 </g>
 <g transform="translate(317 147)">
  <ellipse cx="59" cy="91" rx="76" ry="10" fill="#c38d61" opacity=".43"/>
  <path d="M11 71v18h9l3-18m60 0 3 18h9V71" stroke="#af7350" strokeWidth="2" fill="#cb8959"/>
  <rect x="1" y="4" width="104" height="77" rx="6" fill="#e8a56a" stroke="#b9764f" strokeWidth="2.5"/>
  <rect x="9" y="14" width="91" height="56" rx="4" fill="#af6c4a"/>
  <path d="M12 59h86v11H12z" fill="#ce8655"/>
  <rect x="12" y="25" width="11" height="44" rx="3" fill="#f5cc6d"/><rect x="24" y="20" width="13" height="49" rx="3" fill="#98c7b7"/>
  <rect x="38" y="28" width="9" height="41" rx="3" fill="#ffad91"/><rect x="48" y="24" width="11" height="46" rx="2" transform="rotate(12 48 66)" fill="#fff1ce"/>
  <path d="M14 32h7m-7 29h7m6-33h7m-7 5h7m7 2h4m-4 25h4" stroke="#fff8e6" strokeWidth="2.5"/>
  <rect x="63" y="42" width="41" height="27" rx="5" fill="#f4d894" stroke="#ceb16f" strokeWidth="1.7"/>
  <rect x="74" y="49" width="15" height="5" rx="2.5" fill="#c48f64"/>
  <rect x="-5" y="-3" width="124" height="13" rx="5" fill="#ffc183" stroke="#be8055" strokeWidth="2"/>
  <path d="M-1 0h99" stroke="#ffe0b0" strokeWidth="2"/>
  <path d="M16-3 17-19h17l1 16" fill="#fffcee" stroke="#be825c" strokeWidth="2"/>
  <path d="M25-19v-11m1 6 8-10m-9 10-9-9" stroke="#649358" strokeWidth="3"/>
  <use href="#bloom" x="17" y="-34"/><use href="#bloom" x="32" y="-36"/>
 </g>
 <g id="foliage4" transform="translate(49 198)">
  <ellipse cx="1" cy="50" rx="41" ry="8" fill="#ba7c53" opacity=".38"/>
  <path d="M0 0q-2-30 9-57M1-6q-4-15-21-30M2-7q8-15 20-17" fill="none" stroke="#649452" strokeWidth="4"/>
  <g fill="#70a563"><use href="#leaf" transform="translate(8 -46) rotate(47) scale(1.2)"/><use href="#leaf" transform="translate(-8 -22) rotate(-21) scale(1.15)"/><use href="#leaf" transform="translate(4 -6) rotate(90) scale(1.1)"/></g>
  <g fill="#97be68"><use href="#leaf" transform="translate(2 -25) rotate(6) scale(1.2)"/><use href="#leaf" transform="translate(5 -27) rotate(93)"/><use href="#leaf" transform="translate(-1 0) rotate(-33) scale(1.05)"/></g>
  <path d="M-25 2h50l-4 40q-1 7-20 7t-22-7z" fill="#e78561" stroke="#bc6f50" strokeWidth="2"/>
  <path d="M-21 29q22 5 43 0" stroke="#f9af7c" strokeWidth="14" fill="none"/><rect x="-29" y="-3" width="58" height="13" rx="5" fill="#ffa27c" stroke="#bd7556" strokeWidth="2"/>
 </g>

 <use href="#foliage4" transform="translate(604 -149) scale(1.67)"/>
 <use href="#foliage4" transform="translate(-426 -81) scale(1.38)"/>
 <g transform="translate(-42 -24) scale(1.2 1.34)">
 <ellipse cx="210" cy="274" rx="155" ry="50" fill="#c58965" opacity=".5"/>
 <ellipse cx="210" cy="269" rx="155" ry="50" fill="#70b6a6" stroke="#69a796" strokeWidth="2"/>
 <ellipse cx="210" cy="266" rx="154" ry="48" fill="#a4d8bf"/>
 <ellipse cx="210" cy="266" rx="138" ry="40" fill="#cdf0d4" stroke="#fff6d8" strokeWidth="3" strokeDasharray="7 6"/>
 <use href="#bloom" x="117" y="275"/><use href="#bloom" x="258" y="291"/>

 </g>
</g>
{!night&&<path d="M49 158h123L640 887H410Z" fill="#fffbc6" opacity=".17"/>}
</g>
</svg>
}
