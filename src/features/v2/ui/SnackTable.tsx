export const Ball=()=> <svg viewBox="0 0 48 48" aria-hidden>
    <circle r="21" cx="24" cy="24" fill="#fff4d8" stroke="#a76444" strokeWidth="2.6"/>
    <path d="M8 12q14-17 29-3Q23 9 17 19Q7 25 4 33Q0 21 8 12" fill="#ff8e98"/>
    <path d="M30 43q-8-7-11-21 14 6 25 0 2 15-14 21" fill="#7fc3d4"/>
    <path d="M6 36q21 14 36-4-10 23-36 4" fill="#9d5d3c" opacity=".16"/>
    <path d="M16 18Q23 9 36 9M18 21Q10 24 5 32M18 20Q21 35 30 43M20 20Q30 25 44 21" stroke="#b67551" strokeWidth="1.7" fill="none"/>
    <circle cx="18" cy="20" r="6" fill="#ffd470" stroke="#b67551" strokeWidth="1.8"/>
    <ellipse cx="14" cy="12" rx="4" ry="2" fill="#fff" transform="rotate(-33 14 12)"/>
</svg>


export function Pendant({on:night}:{on:boolean}){
 return <svg viewBox="-43 21 86 72" aria-hidden>
     {night&&<circle cy="80" r="99" fill="url(#halo)"/>}
 <rect x="-8" y="25" width="16" height="16" rx="6" fill="#cc855a"/>
 <circle cy="70" r="13" fill={night?'#fff8ae':'#fff5ce'} stroke="#eab455" strokeWidth="2"/>
 <path d="M-34 66q4-33 34-33t34 33" fill="#f6a24b" stroke="#cc8046" strokeWidth="2"/>
 <path d="M-23 53q4-8 14-12" fill="none" stroke="#ffd087" strokeWidth="4" strokeLinecap="round"/>
 <rect x="-37" y="62" width="74" height="9" rx="4" fill="#ffcb75" stroke="#ce8750" strokeWidth="2"/>
 {night&&<path d="M-28 71h56l46 108H-95Z" fill="#ffd784" opacity=".12"/>}

 </svg>
}export function SnackTable(){
  return <svg viewBox="0 0 220 132" aria-hidden>
    <defs>
      <linearGradient id="oak" x1="0" y1="0" x2=".1" y2="1">
        <stop stopColor="#ffd597"/><stop offset="1" stopColor="#ffc183"/>
      </linearGradient>
      <pattern id="cloth" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
        <rect width="17" height="17" fill="#fff2d9"/>
        <path d="M0 4H17M4 0V17" stroke="#ef916c" opacity=".5" strokeWidth="8"/>
      </pattern>
    </defs>
    <ellipse cx="110" cy="103" rx="99" ry="21" fill="#995929" opacity=".22"/>
    <g stroke="#b97851" strokeWidth="2.8" strokeLinejoin="round">
       <path d="M38 61l-7 48q-1 11 14 8l15-51M160 66l15 51q16 3 14-8l-7-48" fill="#c78650"/>
       <path d="M10 48v14a100 40 0 0 0 200 0V48Z" fill="#e9a56a"/>
       <ellipse cx="110" cy="47" rx="100" ry="40" fill="url(#oak)"/>
       <path d="M21 49q3-13 22-18m126-6q15 5 20 12" opacity=".65" stroke="#fff1bd" fill="none" strokeLinecap="round"/>
       <path d="M41 54L108 9l74 36-57 42-8 19-65-13 1-15Z" fill="url(#cloth)" stroke="#df9d77" strokeWidth="1.7"/>
       <ellipse cx="110" cy="44" rx="69" ry="29" fill="#e6c598"/>
       <ellipse cx="110" cy="40" rx="70" ry="28.5" fill="#fffced" stroke="#bf855e"/>
       <ellipse cx="110" cy="40" rx="57" ry="20" fill="#fff3d7" stroke="#f1cc9d" strokeWidth="2"/>
    </g>
    <g fill="#bb8249"><circle cx="81" cy="49" r="1.8"/><circle cx="88" cy="53" r="1.4"/><circle cx="141" cy="35" r="1.2"/></g>
  </svg>
}
