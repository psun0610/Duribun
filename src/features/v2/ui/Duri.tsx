import type { DuriProps } from './types/map.types'
import s from './MapView.module.scss'

export const Duri = ({count,pose:option='hello'}: DuriProps) => {
    const pose=option==='coffee'?'letter':option==='meal'?'full':option==='ticket'?'trip':option
    const bag=count>=3, camera=count>=10, king=count>=20
    return <svg viewBox="0 0 130 144" className={s.duri} aria-hidden="true" fill="#fff1d8" stroke="#53362c" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="63" cy="134" rx="43" ry="6" fill="#293d32" opacity=".18" stroke="none"/>
        <g className={s.bounce}>
        <g className={s.wave}><path d="M92 90Q112 64 120 77Q129 86 107 105L94 108Z"/><path d="M112 84l3-3" stroke="#ffc7a6" strokeWidth="6"/></g>
        {(bag) ? <><g className={s.pack}><rect x="10" y="76" width="50" height="47" rx="15" fill="#f4b549"/><path d="M13 102q-8-1-4-13q5-17 32-12l4 26q-25 6-32-1" fill="#ffda70"/><circle cx="20" cy="97" r="3.7" fill="#df9b39" strokeWidth="2.6"/></g></> : null}
        <path d="M39 79C25 99 20 119 36 127Q54 136 91 131C118 128 114 100 97 82Z"/>
        <path d="M55 120Q59 98 80 98T103 119Q99 128 80 129T55 120" fill="#fff9ed" stroke="none"/>
        <g className={s.left}><ellipse cx="51" cy="126" rx="9" ry="12" fill="#ffc6a7" transform="rotate(25 51 126)"/></g>
        <g className={s.right}><ellipse cx="99" cy="124" rx="10" ry="11" fill="#ffc6a7" transform="rotate(33 99 124)"/></g>
        {(bag) ? <><path d="M42 86Q23 103 36 118" strokeWidth="10" fill="none"/><path d="M42 86Q24 102 36 118" stroke="#ffcb56" strokeWidth="5" fill="none"/></> : null}
        <g className={s.face}>
        <path d="M25 50C13 29 37 14 53 32Q68 26 84 30C105 9 122 34 110 49Q122 58 117 68C130 96 82 99 56 96Q10 96 17 73Q11 68 20 61Q15 59 25 50Z"/>
        <path d="M31 44Q24 24 46 36M92 34Q111 24 105 43" fill="#ffa6a2" stroke="none"/>
        <path d="M21 77Q39 98 114 81Q105 96 64 95Q26 95 21 77" stroke="none" fill="#f4d6bd"/>
        <g className={s.cheeks} stroke="none" fill="#ffb3a7"><ellipse cx="43" cy="73" rx="12" ry="8"/><ellipse cx="106" cy="70" rx="10" ry="8"/></g>
        <g className={s.eyes} fill="#492820" stroke="none"><ellipse cx="53" cy="62" rx="5.3" ry="6.3"/><ellipse cx="96" cy="59" rx="5.3" ry="6.3"/><circle cx="54" cy="60" r="1.9" fill="white"/><circle cx="97" cy="57" r="1.9" fill="white"/></g>
        <path className={s.smile} d="M47 64q5-10 12-1M90 61q6-10 12-1" fill="none"/>
        <path d="M69 66q4 7 8-1q5 6 8-1" fill="none"/>
        <g className={s.bud}>{(king) ? <><path d="M48 31L42 9L59 18L67 4L76 18L93 10L86 30Z" fill="#ffd464"/><circle cx="67" cy="22" r="4" fill="#ff759c" stroke="none"/></> : <path d="M68 32l-2-9C39 14 58-2 65 11C75-4 89 12 66 23" fill="#ff7792"/>}</g>
        </g>
        {((camera&&pose!=='full'&&pose!=='letter')||pose==='trip') ? <><path d="M44 92L63 112H87L102 90" fill="none"/><rect x="58" y="97" width="38" height="25" rx="6" fill="#4b7369"/><circle cx="79" cy="109" r="8" fill="#dbffff"/><circle cx="65" cy="104" r="2.5" stroke="none" fill="#fff"/></> : null}
        {(pose==='letter') ? <><path d="M60 99H96V120H60Z" fill="white"/><path d="M60 99L78 113L96 99" fill="#ff93ad"/></> : null}
        {(pose==='full') ? <><path d="M50 114V99Q61 88 69 97Q90 95 87 112L75 121Z" fill="#eaa855"/><ellipse cx="81" cy="115" rx="19" ry="11" fill="#fff1d8" strokeWidth="2"/></> : null}
        {(camera&&(pose==='full'||pose==='letter')) ? <><rect x="8" y="92" width="29" height="22" rx="5" fill="#57847b"/><circle cx="23" cy="103" r="7" fill="#dbffff"/><path d="M13 98h2" stroke="#fff" strokeWidth="2"/></> : null}
        <g className={s.paw}><path d="M43 101q6-9 14-3q10-4 12 6q1 11-21 13q-14 1-5-16Z"/></g>
        </g></svg>
}
