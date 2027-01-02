export function RiverArt({sunset,night=false}:{sunset:boolean;night?:boolean}) {
  const light = sunset && !night ? 1 : 0
  const lamps = sunset || night ? 1 : 0
  const stars = [[68,118],[89,160],[128,84],[161,115],[196,36],[201,117],[229,56],[244,178],
    [262,103],[277,47],[306,107],[322,68],[348,94],[370,51],[368,143],[163,186],[16,188],[58,176]]
  const clouds = [[45,149,.78],[222,92,.52],[358,195,.85],[126,189,.36]]
  const flowers = [[19,395,.62],[32,402,.46],[309,382,.55],[367,417,.74],[355,424,.5],
    [24,465,.85],[15,483,.58],[372,505,.7],[354,485,.45],[24,553,.78],[364,647,.94],
    [347,658,.58],[291,689,.63],[56,695,1.15],[33,687,.57],[15,710,.84],[173,744,.7],
    [337,729,1],[375,740,.8],[93,789,.8],[285,783,.55],[295,789,.7]]
  const glints = [[32,309,6],[83,323,3],[61,358,5],[151,302,4],[129,344,5],
    [208,321,4],[196,354,6],[289,300,4],[325,336,6],[367,309,3],[272,362,3]]
  return <svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"
    viewBox="0 0 390 816" preserveAspectRatio="none" data-dusk={!!light} data-night={night}
    style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'hidden'}}
    strokeLinecap="round" strokeLinejoin="round" className="duriRiver">
    <style>{`
      .duriRiver stop {transition:stop-color var(--motion-sky-light) ease}
      .duriRiver path,.duriRiver rect,.duriRiver g {transition:fill var(--motion-river-light) ease,stroke var(--motion-river-light) ease}
      .duriRiver .evening {transition:opacity var(--motion-sky-light) ease,stroke var(--motion-river-light) ease}
      .duriRiver .cloud {animation:riverFloat var(--motion-river-float) ease-in-out infinite alternate}
      .duriRiver .duck {animation:riverDuck var(--motion-river-duck) ease-in-out infinite alternate}
      .duriRiver .bob {animation:riverBob var(--motion-river-bob) ease-in-out infinite alternate}
      .duriRiver .shine {animation:riverShine var(--motion-river-shine) ease-in-out infinite; transform-box:fill-box; transform-origin:center}
      .duriRiver .twig {animation:riverSway var(--motion-river-sway) ease-in-out alternate infinite;transform-box:fill-box;transform-origin:50% 0}
      .duriRiver .petals {animation:riverPetals var(--motion-river-petals) ease-in-out infinite}
      @keyframes riverFloat {from{transform:translateX(-13px)}to{transform:translateX(18px)}}
      @keyframes riverDuck {from{transform:translateX(39px)}to{transform:translateX(-60px)}}
      @keyframes riverBob {from{transform:translateY(-1.5px)}to{transform:translateY(1.5px)}}
      @keyframes riverShine {0%,100%{opacity:.15;transform:scale(.42)}43%{opacity:1;transform:scale(1)}}
      @keyframes riverSway {from{transform:rotate(-3deg)}to{transform:rotate(5deg)}}
      @keyframes riverPetals {0%{opacity:0;transform:translate(0,0) rotate(0deg)}8%,76%{opacity:1}40%{transform:translate(67px,70px) rotate(170deg)}66%{transform:translate(53px,135px) rotate(290deg)}100%{opacity:0;transform:translate(118px,219px) rotate(425deg)}}
      @media (prefers-reduced-motion:reduce) {
        .duriRiver * {transition:none!important;animation:none!important}
        .duriRiver .petals {opacity:0}
      }
    `}</style>
    <defs>
      <linearGradient id="hanSky" x2="0" y2="1">
        <stop stopColor={night?'#172649':sunset?'#9c90cc':'#88d7f6'}/><stop offset=".49" stopColor={night?'#365386':sunset?'#ffada2':'#baebfa'}/>
        <stop offset=".92" stopColor={night?'#998fba':sunset?'#ffdd99':'#fff6d7'}/>
      </linearGradient>
      <linearGradient id="hanWater" x2="0" y2="1">
        <stop stopColor={night?'#577ba2':sunset?'#ffc895':'#ade6eb'}/><stop offset="1" stopColor={night?'#163967':sunset?'#cc9da9':'#71c7dd'}/>
      </linearGradient>
      <linearGradient id="hanLawn" x2="0" y2="1">
        <stop stopColor={night?'#629a8a':sunset?'#d2c579':'#d4eb93'}/><stop offset=".48" stopColor={night?'#427773':sunset?'#aec574':'#a6d985'}/>
        <stop offset="1" stopColor={night?'#223e56':sunset?'#7ba28b':'#7ac395'}/>
      </linearGradient>
      <radialGradient id="hanGlow"><stop stopColor="#ffeb96"/><stop offset="1" stopColor="#fff6bc" stopOpacity="0"/></radialGradient>
      <linearGradient id="hanDusk" x2="0" y2="1">
        <stop stopColor="#eaa1aa" stopOpacity=".1"/><stop offset=".46" stopColor="#fc976f" stopOpacity=".28"/>
        <stop offset="1" stopColor="#85518b" stopOpacity=".32"/>
      </linearGradient>
      <pattern id="hanGingham" width="34" height="23" patternUnits="userSpaceOnUse">
        <rect width="34" height="23" fill="#fff7df"/>
        <rect width="16" height="23" fill="#ff9796" opacity=".37"/>
        <rect width="34" height="11" fill="#ff9796" opacity=".37"/>
      </pattern>
      <g id="hanBloom" fill="#fffcf0">
        {[0,72,144,216,288].map(a=><ellipse key={a} rx="3.1" ry="4.8" transform={'rotate('+a+') translate(0 -4)'}/>)}
        <circle r="3.2" fill="#ffba49"/>
      </g>
      <path id="hanSpark" d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7" fill="#fffcea" stroke="#ffffe4" strokeWidth="1.4"/>
      <path id="hanCloud" d="M-62 8q-3-12 15-13c-2-14 14-25 28-19 10-30 53-16 48 8q18-7 22 10c17-4 23 15 9 15h-111Z" fill="#fffdf1"/>
      <g id="hanArch">
        <path d="M-5 0Q45-58 95 0" stroke={night?'#794f65':'#e79073'} strokeWidth="5" fill="none"/>
        <path d="M-5-2Q45-60 95-2" stroke={night?'#ffb885':'#ffca9c'} strokeWidth="1.8" fill="none"/>
        <path d="M9-1v-12m15 12v-22M45-1v-27M66-1v-22M81-1v-12" stroke={night?'#ba7880':'#e69578'} strokeWidth="2"/>
        <path d="M-5 4h15v22H-5z" fill={night?'#384770':'#939c9e'}/><rect y="4" x="-10" width="25" height="6" fill={night?'#aa8696':'#ffdfbd'} rx="2"/>
      </g>
      <g id="hanDuck">
        <ellipse cy="6" rx="14" ry="2.7" fill="#428991" opacity=".44"/>
        <path d="M-17 7q-5 3 3 4M12 9l8-1m6-2h8" fill="none" stroke="#fff5cf" strokeWidth="1.7"/>
        <g className="bob">
          <path d="M-12-2C-18-14-2-16-1-7l-1 4Q7-1 12-5C13 9-14 10-12-2Z" fill="currentColor" stroke="#ad7748" strokeWidth="1.25"/>
          <path d="M-5 0Q1-4 6 0Q2 5-4 3" fill="#ffd18b"/>
          <path d="M-13-7l-5 2q3 3 6 1Z" fill="#fc8641"/><circle cx="-9.6" cy="-7.9" r="1.15" fill="#5b4233"/>
        </g>
      </g>
      <path id="hanBlade" d="M-5-3l5 5 4-7" fill="none" stroke={night?'#82bc99':'#649e58'} strokeWidth="3" opacity=".47"/>
      <path id="hanLeaf" d="M0 0Q-15 11 0 29Q16 14 0 0Z"/>
      <g id="hanLeaves">
        <path d="M0 0q11 25 11 49" fill="none" stroke="#6e9b52" strokeWidth="2"/>
        <use href="#hanLeaf" transform="translate(6 12) rotate(53)" fill={night?'#5c9582':'#a2d473'}/>
        <use href="#hanLeaf" transform="translate(8 20) rotate(-40)" fill={night?'#367675':'#83bd63'}/>
        <use href="#hanLeaf" transform="translate(10 32) rotate(28) scale(.83)" fill={night?'#316a69':'#72b368'}/>
        <use href="#hanLeaf" transform="translate(11 45) rotate(-14) scale(.78)" fill={night?'#76ae92':'#abd974'}/>
      </g>
    </defs>

    <rect width="390" height="302" fill="url(#hanSky)"/>
    <g opacity={lamps} className="evening">
      {[[27,170],[107,110],[222,159],[288,83],[340,124],[181,78],[382,66]].map(([x,y],i)=><use key={i} href="#hanSpark" transform={`translate(${x} ${y}) scale(.55)`}/>)}
    </g>
    <g transform="translate(292.5 163.2)" className="evening" opacity={night?0:1}>
      <circle r="93" fill="url(#hanGlow)"/><circle r="38" fill="#fff8ce" opacity=".49"/>
      <circle r="32" fill="#ffd478"/><circle cy="-2" r="30" fill="#ffec90"/>
      <path d="M-22-11q5-10 18-12" fill="none" stroke="#fff8cc" strokeWidth="4"/>
      <circle r="30" className="evening" opacity={light} fill="#fff7d8"/>
    </g>
    <g className="evening" opacity={night?1:0}>
      {stars.map(([x,y],i)=><g key={x} transform={`translate(${x} ${y})`}>
        {i%4===0 ? <g transform="scale(.43)"><use href="#hanSpark" className="shine" style={{animationDelay:-i*.31+'s'}}/></g>
          : <circle r={i%3===0?1.6:1.05} fill="#fff5d6" opacity={i%2===0 ? .92 : .65}/>}
      </g>)}
      <g transform="translate(292.5 153)">
        <circle r="77" fill="url(#hanGlow)" opacity=".34"/>
        <circle r="39" fill="#fff2a3" opacity=".13"/>
        <circle r="30" fill="#ffcf75"/>
        <circle cy="-1.8" r="28.6" fill="#fff1b1"/>
        <path d="M-21-11q5-10 17-12" fill="none" stroke="#fffce4" strokeWidth="3.5"/>
        <g fill="#f6ce75" opacity=".59"><circle cx="12" cy="10" r="5"/><circle cx="18" cy="0" r="2.5"/><circle cx="-9" cy="15" r="3.5"/></g>
      </g>
    </g>
    {clouds.map(([x,y,k],i)=><g transform={`translate(${x} ${y}) scale(${k})`} key={i} className="evening" opacity={night ? .13 : .86}>
      <use href="#hanCloud" className="cloud" style={{animationDelay:-i*9+'s'}}/>
    </g>)}
    <g stroke="#6795a1" strokeWidth="2.3" className="evening" opacity={night?0:1} fill="none"><path d="M178 148q7-1 9 5 1-7 9-9m1 17q5 0 6 3 1-5 7-6"/></g>

    <path d="M0 214q30-35 59-12t53 12q45 10 83 5t68 5q22 9 64-15t63-9v94H0Z" fill={night?'#535d91':'#add4c9'}/>
    <g transform="translate(140 218)">
      <path d="M-5 1l3-55h5l3 55Z" fill={night?'#a499bc':'#e1b9a2'} stroke={night?'#6c6287':'#b8897c'} strokeWidth="1.5"/>
      <path d="M0-54v-32" stroke="#c56b57" strokeWidth="2.5"/>
      <path d="M0-67v-4M0-79v-4" stroke="#fff6de" strokeWidth="2.5"/>
      <rect x="-4" y="-64" width="8" height="11" rx="2" fill="#d56a52"/>
      <rect x="-9" y="-54" width="18" height="14" rx="4" fill="#fff6db" stroke="#c68c71" strokeWidth="1.5"/>
      <rect x="-9" y="-50" width="18" height="6" fill={night?'#ffbf6f':'#829aa4'}/><path d="M-10-40h20" stroke="#de876a" strokeWidth="3"/>
      <circle cy="-86" r="2" fill="#ff805e"/><circle cy="-86" r="2.5" fill="#fff9be" className="evening" opacity={lamps}/>
      <circle cy="-86" r="11" fill="url(#hanGlow)" className="evening" opacity={night ? .57 : 0}/>
    </g>
    <path d="M0 252Q73 242 112 218q28-17 54-4t52 18q18-5 37 5l53 39H0" fill={night?'#314970':'#699f88'}/>
    <path d="M50 245q14-12 27-6 7-11 18-8 12-13 22-9 11-12 20-7 30 7 44 24l38 20H60" fill={night?'#427080':'#96c17d'}/>
    {[[0,42,23],[24,36,11],[38,58,16],[59,47,23],[85,29,12],[104,37,17],[125,30,23],[153,27,11],[176,38,26],[207,54,14],[225,46,13],[241,32,18],[264,37,12],[283,50,13],[301,30,20],[327,45,18],[350,32,11],[365,51,23]].map(([x,h,w],i)=>
      <g key={x} transform={`translate(${x} ${268-h})`}>
        <rect width={w} height={h} fill={(night?['#304168','#43537e','#35426b','#49507c']:['#ffe1be','#faf1d6','#a5c6cc','#f0c7ad'])[i%4]} rx="2"/>
        <rect x={w*.7} width={w*.3} height={h} fill="#7697a1" opacity=".27"/>
        <path d={`M4 6h${w*.39}m0 6h-${w*.39}m0 6h${w*.39}`} stroke={night?['#ffca83','#b1cfee','#fff0ac','#7787ac'][i%4]:sunset?'#fff6b9':'#94aab0'} strokeWidth="2"/>
      </g>)}
    <rect y="264" width="390" height="150" fill="url(#hanWater)"/>
    <path d="M0 254q15-18 35-6 8-8 21-5 12-10 19 0 14-5 21 7 13-6 18 1 20-13 32 5 15-9 26 0 21-8 30 4h188v7H0" fill={night?'#244560':'#70a883'}/>
    <g transform="translate(148 254)">
      {[0,100,200].map(x=><use key={x} href="#hanArch" x={x}/>)}
      <path d="M-15 1h270" stroke={night?'#784861':'#c47760'} strokeWidth="7"/><path d="M-15-2h270" stroke={night?'#ffb176':'#ffe8bc'} strokeWidth="3"/>
      <path d="M-13 0h268" stroke="#fffab1" strokeDasharray="1 9" strokeWidth="3" className="evening" opacity={lamps}/>
    </g>
    <g fill="none" strokeWidth="3">
      <path d="M3 278h42m15 3h39m28 5h49m-85 9h23m215-11h57m-242 35h34m-164 17h52m32 20h59m153-41h29m-43 37h85m-2-16h29" stroke={night?'#86a5d1':'#f2ffed'} opacity=".7"/>
      <path d="M-2 315h22m35-23h31m19 38h23m43-24h60m-17 35h56m-49 24h13m106-65h32M2 366h134" stroke="#3d9abc" opacity=".28"/>
      <path d="M254 274h76m-59 7h32m-54 8h45m14 0h16m-42 9h36m-48 6h20m5 10h19m-38 14h37m-26 16h23m-21 16h17" stroke="#fff3af" strokeWidth="4" className="evening" opacity={night ? .8 : light}/>
      <g className="evening" opacity={night ? .78 : 0}>
        <path d="M38 272h23m-15 5h10m-8 7h6M115 271h19m-15 6h11m-8 6h3M181 274h18m-13 6h7M213 270h22m-18 6h10m-6 9h5M357 270h23m-16 6h9" stroke="#ffd592" opacity=".72"/>
        <ellipse cx="293" cy="308" rx="40" ry="60" fill="url(#hanGlow)" opacity=".32"/>
      </g>
    </g>
    <g className="duck">
      <use href="#hanDuck" color="#fffbee" transform="translate(226 316)"/>
      <use href="#hanDuck" color="#ffdb74" transform="translate(260 325) scale(.8)"/>
    </g>
    {glints.map(([x,y,n],i)=><g key={x} transform={`translate(${x} ${y}) scale(${n/6})`}><use href="#hanSpark" className="shine" style={{animationDelay:-i*.71+'s'}}/></g>)}

    <path d="M0 340q14-16 30 1 18-16 29 5 21-6 28 18l40 19H0m390-54q-20-17-32 7-17-8-23 9-17-6-27 24h82" fill={night?'#235166':'#6fb079'}/>
    <path d="M0 354q25-12 40 4 20-8 31 7l50 18H0m390-36q-13-5-23 5-14-9-28 8l-57 19h108" fill={night?'#408379':'#a0d174'}/>
    <path d="M0 359Q170 380 390 354V816H0Z" fill="url(#hanLawn)"/>
    <path d="M0 365q161 20 390-4" fill="none" stroke={night?'#a4c8aa':'#ecf8a5'} strokeWidth="5"/>
    <path d="M0 406q86 27 150-7t141-5q58 21 99 18v44q-28-16-66-9T203 431q-90-29-203 19" fill={night?'#b3d9c9':'#fff6ad'} opacity=".24"/>
    <path d="M0 558q38-6 72 16t78 16q44 0 50 20-15 12-44 8 11 21-47 21-20 25-54 14-20 20-55 16Z" fill="#539e77" opacity=".16"/>
    {Array.from({length:41},(_,i)=><use key={i} href="#hanBlade" transform={`translate(${(i*83+17)%390} ${380+(i*47)%432}) scale(${.53+i%3*.2})`}/>)}
    {flowers.map(([x,y,k])=><use key={x+'-'+y} href="#hanBloom" transform={`translate(${x} ${y}) scale(${k})`}/>)}

    <g transform="rotate(-3 195 504)">
      <path d="M57 448Q55 438 73 439H314Q330 438 333 450L363 566Q367 579 350 581H43Q29 580 31 568Z" fill="#538861" opacity=".25"/>
      <path d="M58 444Q60 432 75 432H315Q329 432 332 444L361 562Q364 573 351 574H43Q30 574 33 562Z" fill="url(#hanGingham)" stroke="#e69e7e" strokeWidth="2"/>
      <path d="M62 446Q63 437 76 437H313Q325 437 327 447L355 560Q357 568 348 568H46Q36 568 38 560Z" fill="none" stroke="#fffcf2" strokeWidth="2" strokeDasharray="4 5"/>
      <path d="M316 573l45-32-5 23q-1 9-14 9Z" fill="#ffcfb5" stroke="#e69e7e" strokeWidth="1.6"/>
      <path d="M317 572q35-8 39-26" fill="none" stroke="#fff3df" strokeWidth="3"/>
      {Array.from({length:29},(_,i)=><path key={i} d={`M${45+i*10} 575l${(i-14)/5} 5`} stroke="#fff6d9" strokeWidth="3"/>)}
    </g>

    <g transform="translate(86 612)" stroke="#a86236" strokeWidth="2.3">
      <ellipse cy="44" rx="55" ry="10" fill="#528353" opacity=".34" stroke="none"/>
      <path d="M-42 0L-36 35Q-35 46 1 46Q35 46 36 35L42 0Z" fill="#e89c53"/>
      <path d="M-38 14Q0 27 38 14M-37 25Q0 39 37 25M-34 35Q0 47 35 35" stroke="#ffce79" strokeWidth="4" fill="none"/>
      <path d="M-30 13l3 25M-17 10l2 33M-3 14v30M11 11l-2 32M25 11l-3 31" fill="none" opacity=".5"/>
      <ellipse rx="45" ry="16" fill="#ffce78"/><ellipse rx="39" ry="11.5" fill="#b9723e" stroke="none"/>
      <path d="M-41-3C-41-56 41-56 41-3" strokeWidth="9" fill="none"/><path d="M-41-3C-41-56 41-56 41-3" stroke="#f7b964" strokeWidth="4" fill="none"/>
      <path d="M-37 2q14-9 40-4L21 9l-6 19q-30-5-42-1Z" fill="#fff4d9" stroke="#ce8662" strokeWidth="1.5"/>
      <path d="M-26 7l8 17m5-16 7 15m6-12 4 11" stroke="#ffa290" strokeWidth="5"/>
      <use href="#hanBloom" x="30" y="12" stroke="none"/>
    </g>
    <path d="M0 359Q170 380 390 354V816H0Z" className="evening" opacity={night ? .26 : 0} fill="#1a2454"/>
    <g>
      <path d="M-8 8l3 156Q11 86 51 72L132 32" fill="none" stroke={night?'#554151':'#976342'} strokeWidth="14"/>
      <path d="M0 0H218q-18 24-51 21-4 23-29 20-5 21-35 21-3 23-36 20-7 26-38 19Q24 130 0 127Z" fill={night?'#234f5c':'#66a969'}/>
      <path d="M0 0H185q-10 23-43 12-9 24-35 20-12 23-33 15-9 25-32 20Q27 88 0 79Z" fill={night?'#377475':'#93cc75'}/>
      <path d="M0 0H96Q86 22 64 17 50 43 34 33 18 54 0 42Z" fill={night?'#618d84':'#bbde76'}/>
      {[[3,101,1.02,4],[57,73,.68,-7],[91,46,.86,-20],[142,26,.74,-6],[179,8,.56,-25]].map(([x,y,k,a],i)=>
        <g key={x} transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`}><use href="#hanLeaves" className="twig" style={{animationDelay:-i*1.3+'s'}}/></g>)}
      {[[20,62],[31,56],[75,25],[114,44],[125,35],[146,12],[43,84]].map(([x,y],i)=><use key={i} href="#hanBloom" transform={`translate(${x} ${y}) scale(${i%2?.54:.85})`}/>)}
      {[[23,84],[71,51],[126,33]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}><ellipse className="petals" rx="3" ry="5.5" fill="#fffce7" style={{animationDelay:-i*5+'s'}}/></g>)}
    </g>
    <rect width="390" height="816" fill="url(#hanDusk)" className="evening" opacity={light}/>
    <g opacity={lamps} className="evening">
      {[[24,418],[78,386],[334,385],[362,458],[16,544],[127,675],[302,638],[348,715]].map(([x,y],i)=>
        <g key={x} transform={`translate(${x} ${y})`}><circle r="8" fill="url(#hanGlow)" className="shine" style={{animationDelay:-i*.45+'s'}}/><circle r="1.6" fill="#fff8ac"/></g>)}
    </g>
  </svg>
}
