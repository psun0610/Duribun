import { OnPaws } from './OnPaws'
// DURI-02 • 5474f18 • frames from pet.js and turns.js. Keep all paths and
// coordinates intact. Only the containing groups and blush can move.
import type { ReactNode } from 'react'
import type { PetSpecies } from '../../types'
import s from './PetArt.module.scss'

type Props = {walking?:boolean; species:PetSpecies; stage:number; blush:string; item:ReactNode; ribbon:ReactNode}

export function Front({species,stage,blush}:Props) {
    switch (species) {
        case 'cat': return <>
            <g transform="translate(10 5)">
            <path d="M40 125C16 143 -7 120 1 94C6 80 19 86 15 99Q10 120 36 111Z" fill="#fff1d8"/>
            <path d="M3 100Q9 105 13 102L12 110Q6 110 2 108Z" fill="#eeb479" stroke="none"/>
            <g className={s.wave}>
            <path d="M92 90Q112 64 120 77Q129 86 107 105L94 108Z"/>
            <path d="M112 84l3-3" stroke="#ffc7a6" strokeWidth="6"/>
            </g>
            <path d="M39 79C25 99 20 119 36 127Q54 136 91 131C118 128 114 100 97 82Z"/>
            <path d="M55 120Q59 98 80 98T103 119Q99 128 80 129T55 120" fill="#fff9ed" stroke="none"/>
            <g data-step="0">
            <ellipse cx="51" cy="126" rx="9" ry="12" fill="#ffc6a7" transform="rotate(25 51 126)"/>
            </g>
            <g data-step="1">
            <ellipse cx="99" cy="124" rx="10" ry="11" fill="#ffc6a7" transform="rotate(33 99 124)"/>
            </g>
            <g transform="translate(-1 3) rotate(-3)">
            <path d="M24 55L23 23Q24 12 33 17L58 32Q70 29 84 32L105 15Q113 11 114 22L112 52C130 90 105 97 68 96Q5 99 24 55Z" fill="#fff1d8"/>
            <path d="M21 74C36 97 102 91 115 74Q106 96 67 94Q30 95 21 74" fill="#f4d6bd" stroke="none"/>
            <path d="M31 45L30 24L48 36ZM94 36L107 23L106 44Z" fill="#ffa6a2" stroke="none"/>
            <path d="M56 34Q62 54 67 33L71 33Q76 50 81 34Q69 31 56 34" fill="#eeb479" stroke="none"/>
            <ellipse cx="42" cy="72" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <ellipse cx="104" cy="72" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <g transform="translate(52 59)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(94 59)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(74 66)">
    {stage>=4 && <path transform="translate(0 0)" d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>}<path d="M-8 0Q-5 7 0 0Q4 7 8 0" fill="none" strokeWidth="3.2"/>
            </g>
            <path d="M31 67l-18 -3M31 74l-16 4M110 67l15 -4M110 74l14 4" fill="none" strokeWidth="2.6"/>
            </g>
            <g>
            <path d="M43 101q6-9 14-3q10-4 12 6q1 11-21 13q-14 1-5-16Z"/>
            </g>
            </g>
        </>
        case 'dog': return <>
            <g transform="translate(10 5)">
            <path d="M39 117C9 133 -2 103 10 96C22 91 14 115 39 104Z" fill="#eeb479"/>
            <g className={s.wave}>
            <path d="M92 90Q112 64 120 77Q129 86 107 105L94 108Z"/>
            <path d="M112 84l3-3" stroke="#ffc7a6" strokeWidth="6"/>
            </g>
            <path d="M39 79C25 99 20 119 36 127Q54 136 91 131C118 128 114 100 97 82Z"/>
            <path d="M55 120Q59 98 80 98T103 119Q99 128 80 129T55 120" fill="#fff9ed" stroke="none"/>
            <g data-step="0">
            <ellipse cx="51" cy="126" rx="9" ry="12" fill="#ffc6a7" transform="rotate(25 51 126)"/>
            </g>
            <g data-step="1">
            <ellipse cx="99" cy="124" rx="10" ry="11" fill="#ffc6a7" transform="rotate(33 99 124)"/>
            </g>
            <g transform="translate(-3 4) rotate(-3)">
            <path d="M88 35Q120 22 129 63Q131 83 110 73Z" fill="#eeb479"/>
            <path d="M21 61C23 36 44 23 73 26C101 25 113 44 116 60C135 84 106 96 72 96C27 99 9 84 21 61Z" fill="#fff1d8"/>
            <path d="M21 74C36 97 102 91 115 74Q106 96 67 94Q30 95 21 74" fill="#f4d6bd" stroke="none"/>
            <path d="M46 33C39 20 18 35 10 53C-3 82 17 88 29 74Q35 66 38 49" fill="#eeb479"/>
            <path d="M13 65Q13 76 25 71Q12 86 9 68Z" fill="#da945b" stroke="none"/>
            <ellipse cx="45" cy="73" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <ellipse cx="107" cy="73" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <g transform="translate(55 66)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(97 66)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(76 68)">
            <ellipse cx="0" cy="2" rx="13" ry="8.5" fill="#fff9ed" stroke="none"/>
    {stage>=4 && <path transform="translate(0 1)" d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>}
    <path d="M-4 -2C-5 -5 5 -5 4 -2Q0 4 -4 -2" fill="#492820" stroke="none"/>
            <path d="M0 0v2M-6 3Q-3 7 0 2Q3 7 6 3" fill="none" strokeWidth="2.65"/>
            </g>
            </g>
            <g>
            <path d="M43 101q6-9 14-3q10-4 12 6q1 11-21 13q-14 1-5-16Z"/>
            </g>
            </g>
        </>
        case 'hamster': return <>
            <g transform="translate(10 5)">
            <g className={s.wave}>
            <path d="M92 90Q112 64 120 77Q129 86 107 105L94 108Z"/>
            <path d="M112 84l3-3" stroke="#ffc7a6" strokeWidth="6"/>
            </g>
            <path d="M39 79C25 99 20 119 36 127Q54 136 91 131C118 128 114 100 97 82Z"/>
            <path d="M55 120Q59 98 80 98T103 119Q99 128 80 129T55 120" fill="#fff9ed" stroke="none"/>
            <g data-step="0">
            <ellipse cx="51" cy="126" rx="9" ry="12" fill="#ffc6a7" transform="rotate(25 51 126)"/>
            </g>
            <g data-step="1">
            <ellipse cx="99" cy="124" rx="10" ry="11" fill="#ffc6a7" transform="rotate(33 99 124)"/>
            </g>
            <g>
            <path d="M25 50C13 29 37 14 53 32Q68 26 84 30C105 9 122 34 110 49Q122 58 117 68C130 96 82 99 56 96Q10 96 17 73Q11 68 20 61Q15 59 25 50Z"/>
            <path d="M31 44Q24 24 46 36M92 34Q111 24 105 43" fill="#ffa6a2" stroke="none"/>
            <path d="M21 77Q39 98 114 81Q105 96 64 95Q26 95 21 77" stroke="none" fill="#f4d6bd"/>
            <g stroke="none" fill={blush}>
            <ellipse cx="43" cy="73" rx="12" ry="8" data-blush=""/>
            <ellipse cx="106" cy="70" rx="10" ry="8" data-blush=""/>
            </g>
            <g transform="translate(53 62)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(96 59)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
    {stage>=4 && <path transform="translate(77 65)" d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>}<path d="M69 66q4 7 8-1q5 6 8-1" fill="none"/>
            </g>
            <g>
            <path d="M43 101q6-9 14-3q10-4 12 6q1 11-21 13q-14 1-5-16Z"/>
            </g>
            </g>
        </>
        case 'bear': return <>
            <g transform="translate(10 5)">
            <ellipse cx="65" cy="104" rx="46" ry="32" fill="#fff1d8" strokeWidth="3.5"/>
            <ellipse cx="69" cy="113" rx="28" ry="21" fill="#fff9ed" stroke="none"/>
            <g className={s.wave}>
            <path d="M96 99Q104 67 125 73Q140 84 107 112" fill="#fff1d8"/>
            <ellipse cx="120" cy="85" rx="6" ry="7" fill="#ffc6a7" stroke="none"/>
            </g>
            <g transform="translate(-2 3) rotate(-3)">
            <ellipse cx="31" cy="39" rx="18" ry="18" fill="#fff1d8" strokeWidth="3.5"/>
            <ellipse cx="104" cy="39" rx="18" ry="18" fill="#fff1d8" strokeWidth="3.5"/>
            <ellipse cx="31" cy="39" rx="10" ry="10" fill="#eeb479" stroke="none"/>
            <ellipse cx="104" cy="39" rx="10" ry="10" fill="#eeb479" stroke="none"/>
            <path d="M15 68C14 41 39 27 68 27C99 26 121 44 121 67Q125 98 68 98Q11 99 15 68Z" fill="#fff1d8"/>
            <path d="M21 74C36 97 102 91 115 74Q106 96 67 94Q30 95 21 74" fill="#f4d6bd" stroke="none"/>
            <ellipse cx="40" cy="74" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <ellipse cx="102" cy="74" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <g transform="translate(50 67)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(92 67)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(71 69)">
            <ellipse cx="0" cy="2" rx="13" ry="8.5" fill="#ffe2bb" stroke="none"/>
    {stage>=4 && <path transform="translate(0 1)" d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>}
    <path d="M-4 -2C-5 -5 5 -5 4 -2Q0 4 -4 -2" fill="#492820" stroke="none"/>
            <path d="M0 0v2M-6 3Q-3 7 0 2Q3 7 6 3" fill="none" strokeWidth="2.65"/>
            </g>
            </g>
            <g transform="translate(28 106) rotate(-22)">
            <ellipse cx="0" cy="0" rx="14" ry="10" fill="#fff1d8" strokeWidth="3.5"/>
            </g>
            <g data-step="0" transform="translate(37 123) rotate(-23)">
            <ellipse cx="0" cy="0" rx="16" ry="16" fill="#fff1d8" strokeWidth="3.5"/>
            <ellipse cx="0" cy="1" rx="10" ry="10" fill="#ffc6a7" stroke="none"/>
            </g>
            <g data-step="1" transform="translate(98 123) rotate(23)">
            <ellipse cx="0" cy="0" rx="16" ry="16" fill="#fff1d8" strokeWidth="3.5"/>
            <ellipse cx="0" cy="1" rx="10" ry="10" fill="#ffc6a7" stroke="none"/>
            </g>
            </g>
        </>
        case 'mochi': return <>
            <g data-step="0" transform="translate(54 133) rotate(24)">
            <ellipse cx="0" cy="0" rx="9" ry="10" fill="#ffc6a7" strokeWidth="3.5"/>
            </g>
            <g data-step="1" transform="translate(108 131) rotate(-32)">
            <ellipse cx="0" cy="0" rx="9" ry="10" fill="#ffc6a7" strokeWidth="3.5"/>
            </g>
            <g className={s.wave}>
            <g transform="translate(137 84) rotate(30)">
            <path d="M-8 13C-15 -4 -7 -15 2 -13Q17 -10 8 15Z" fill="#fffaf1"/>
            </g>
            </g>
            <path d="M17 97C17 82 32 77 36 64C48 33 104 31 119 66C125 80 140 80 140 103C140 126 110 132 78 132C45 132 14 126 17 97Z" fill="#fffaf1"/>
            <path d="M19 100C28 129 123 132 138 101C138 142 14 138 19 100" fill="#f6dfc9" stroke="none"/>
            <g transform="translate(84 87) rotate(-5)">
            <ellipse cx="-33" cy="8" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <ellipse cx="33" cy="8" rx="10" ry="7" data-blush="" fill={blush} stroke="none"/>
            <g transform="translate(-21 0)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(21 0)" stroke="none">
            <path className={s.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
            <g className={s.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage>=2?2.2:1.9} fill="white"/>
      {stage>=3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
    </g>
            </g>
            <g transform="translate(0 4)">
    {stage>=4 && <path transform="translate(0 0)" d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>}<path d="M-8 0Q-5 7 0 0Q4 7 8 0" fill="none" strokeWidth="3.2"/>
            </g>
            </g>
            <g transform="translate(46 108) rotate(27)">
            <path d="M-8 4C-13 -9 9 -12 9 -1Q9 7 0 7" fill="#fffaf1" strokeWidth="3.2"/>
            </g>
            <g transform="translate(55 62)">
            <ellipse cx="0" cy="0" rx="3.5" ry="2.8" fill="white" stroke="none"/>
            <ellipse cx="-6" cy="6" rx="1.7" ry="1.6" fill="white" stroke="none"/>
            </g>
        </>
    }
}

export function Near({species,ribbon}:Props) {
    switch (species) {
        case 'cat': return <>
            <path d="M54 118C30 125 23 114 27 97C30 84 13 84 12 98Q9 144 58 132Z"/>
            <path d="M14 99Q20 103 25 100L24 108Q19 110 14 106Z" fill="#eeb479" stroke="none"/>
            <path d="M111 95Q134 67 139 85Q139 99 115 107"/>
            <path d="M98 115Q117 106 121 121L113 132H98Z"/>
            <g data-step="1">
            <g transform="translate(117 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="8" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <path d="M52 81C28 99 24 135 66 136Q128 141 108 86Z"/>
            <ellipse cx="87" cy="115" rx="24" ry="16" fill="#fff9ed" stroke="none"/>
            <g transform="translate(96 109) scale(.84 .8)">{ribbon}</g>
            <g data-step="0">
            <g transform="translate(63 131) rotate(26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <g>
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>
            <path d="M35 54L34 25Q34 14 45 19L68 33Q83 30 99 35L117 21Q125 15 125 27L123 51C149 91 120 100 82 100Q10 100 35 54Z"/>
            <path d="M35 81C48 99 115 100 131 77Q127 98 82 98Q47 98 35 81Z" fill="#f4d6bd" stroke="none"/>
            <path d="M41 45L41 26L57 36ZM107 37L119 28L118 46Z" fill="#ffa6a2" stroke="none"/>
            <path d="M80 34Q85 53 90 35L93 35Q98 51 102 37Q89 33 80 34Z" fill="#eeb479" stroke="none"/>
            <ellipse cx="68" cy="77" rx="10" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <ellipse cx="124" cy="75" rx="6" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(83 65)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(118 63) scale(.78 .95)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(104 71)">
            <path d="M-4 1Q0-1 4 1Q4 11-2 7Q-4 6-4 1Z" fill="#ff9b92"/>
            <path d="M-7-1Q-4 5 0-1Q4 4 7-1" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
            <path d="M55 71L38 68M55 78L39 82M130 70l10-3M129 76l10 3" strokeWidth="2.8" stroke="#53362c" fill="none"/>
        </>
        case 'dog': return <>
            <path d="M57 111Q34 118 28 102C23 89 8 97 15 111Q26 136 57 126Z" fill="#eeb479"/>
            <path d="M16 106Q20 102 26 103Q18 90 16 106" fill="#fffaf1" stroke="none"/>
            <path d="M111 95Q134 67 139 85Q139 99 115 107"/>
            <path d="M98 115Q117 106 121 121L113 132H98Z"/>
            <g data-step="1">
            <g transform="translate(117 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="8" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <path d="M52 81C28 99 24 135 66 136Q128 141 108 86Z"/>
            <ellipse cx="87" cy="115" rx="24" ry="16" fill="#fff9ed" stroke="none"/>
            <g transform="translate(96 109) scale(.84 .8)">{ribbon}</g>
            <g data-step="0">
            <g transform="translate(63 131) rotate(26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <g>
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>
            <path d="M99 38Q129 21 138 64Q141 80 125 78Z" fill="#eeb479"/>
            <path d="M33 69C30 43 55 30 83 30C113 30 129 47 130 65C146 89 119 100 85 100Q31 101 33 69Z"/>
            <path d="M35 81C48 99 115 100 131 77Q127 98 82 98Q47 98 35 81Z" fill="#f4d6bd" stroke="none"/>
            <g>
            <path d="M63 38C46 21 24 47 20 67Q17 93 42 86Q57 80 57 54" fill="#eeb479"/>
            <path d="M25 72Q28 86 45 76Q28 95 25 72Z" fill="#da945b" stroke="none"/>
            </g>
            <ellipse cx="70" cy="80" rx="10" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <ellipse cx="124" cy="77" rx="6" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(84 70)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(118 68) scale(.78 .95)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(103 74)">
            <ellipse cx="-1" cy="1" rx="12" ry="9" fill="#fffaf1" stroke="none"/>
            <path d="M-4 -3C-6 -7 5 -7 4 -3Q0 3-4 -3" fill="#492820" stroke="none"/>
            <path d="M0-1V1M-6 2Q-4 6 0 1Q3 5 5 2" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
        </>
        case 'hamster': return <>
            <ellipse cx="40" cy="117" rx="9" ry="8" fill="#fffaf1"/>
            <path d="M111 95Q134 67 139 85Q139 99 115 107"/>
            <path d="M98 115Q117 106 121 121L113 132H98Z"/>
            <g data-step="1">
            <g transform="translate(117 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="8" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <path d="M54 86C23 108 34 140 76 137Q129 137 107 86Z"/>
            <ellipse cx="87" cy="115" rx="24" ry="16" fill="#fff9ed" stroke="none"/>
            <g transform="translate(96 109) scale(.84 .8)">{ribbon}</g>
            <g data-step="0">
            <g transform="translate(63 131) rotate(26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <g>
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>
            <ellipse cx="111" cy="39" rx="15" ry="15"/>
            <ellipse cx="111" cy="38" rx="9" ry="9" fill="#ffa6a2" stroke="none"/>
            <path d="M35 58Q33 55 39 51C26 30 52 16 68 36Q117 26 127 57Q135 62 132 67C151 94 117 103 80 101Q18 103 27 73Q22 66 35 58Z"/>
            <path d="M30 79Q49 103 134 80Q125 100 80 99Q34 99 30 79" fill="#f4d6bd" stroke="none"/>
            <path d="M44 47Q39 29 59 40Q51 41 44 47" fill="#ffa6a2" stroke="none"/>
            <ellipse cx="66" cy="79" rx="13" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <ellipse cx="125" cy="76" rx="7" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(82 67)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(119 64) scale(.78 .95)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(104 72)">
            <path d="M-4 1Q0-1 4 1Q4 11-2 7Q-4 6-4 1Z" fill="#ff9b92"/>
            <path d="M-7-1Q-4 5 0-1Q4 4 7-1" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
        </>
        case 'bear': return <>
            <ellipse cx="40" cy="112" rx="12" ry="11" fill="#eeb479"/>
            <path d="M111 95Q134 67 139 85Q139 99 115 107"/>
            <path d="M98 115Q117 106 121 121L113 132H98Z"/>
            <g data-step="1">
            <g transform="translate(117 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="11" ry="15"/>
            <ellipse cx="1" cy="1" rx="6" ry="9" fill="#ffc7a6" stroke="none"/>
            </g>
            </g>
            <path d="M44 82Q8 136 76 139Q139 141 107 82Z"/>
            <ellipse cx="87" cy="115" rx="24" ry="16" fill="#fff9ed" stroke="none"/>
            <g transform="translate(96 109) scale(.84 .8)">{ribbon}</g>
            <g data-step="0">
            <g transform="translate(63 128) rotate(26)">
            <ellipse cx="0" cy="0" rx="14" ry="15"/>
            <ellipse cx="1" cy="1" rx="9" ry="9" fill="#ffc7a6" stroke="none"/>
            </g>
            </g>
            <g>
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>
            <ellipse cx="114" cy="43" rx="18" ry="18"/>
            <ellipse cx="114" cy="43" rx="10" ry="10" fill="#eeb479" stroke="none"/>
            <path d="M30 73C29 47 53 33 83 33C114 33 133 52 133 74Q135 102 81 102Q25 102 30 73Z"/>
            <path d="M34 82Q76 111 130 81Q119 101 79 100Q44 99 34 82" fill="#f4d6bd" stroke="none"/>
            <ellipse cx="43" cy="43" rx="18" ry="18"/>
            <ellipse cx="43" cy="43" rx="10" ry="10" fill="#eeb479" stroke="none"/>
            <ellipse cx="71" cy="81" rx="10" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <ellipse cx="124" cy="79" rx="6" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(84 71)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(118 70) scale(.78 .95)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(104 76)">
            <ellipse cx="-1" cy="1" rx="12" ry="9" fill="#ffe1b5" stroke="none"/>
            <path d="M-4 -3C-6 -7 5 -7 4 -3Q0 3-4 -3" fill="#492820" stroke="none"/>
            <path d="M0-1V1M-6 2Q-4 6 0 1Q3 5 5 2" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
        </>
        case 'mochi': return <>
            <g data-step="0">
            <ellipse cx="71" cy="134" rx="10" ry="9" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="119" cy="129" rx="9" ry="10" fill="#ffc7a6"/>
            </g>
            <ellipse cx="136" cy="87" rx="9" ry="12" fill="#fffaf1"/>
            <path d="M22 100C22 81 37 80 42 66C55 31 108 32 123 66C130 81 141 83 141 103Q141 133 82 133Q19 133 22 100Z" fill="#fffaf1"/>
            <path d="M24 103Q41 140 139 108Q136 131 82 131Q28 131 24 103" fill="#f6dfc9" stroke="none"/>
            <ellipse cx="59" cy="61" rx="3.5" ry="3" fill="white" stroke="none"/>
            <ellipse cx="53" cy="68" rx="2" ry="2" fill="white" stroke="none"/>
            <ellipse cx="73" cy="99" rx="10" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <ellipse cx="132" cy="97" rx="6" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(87 88)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(124 85) scale(.78 .95)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(109 93)">
            <path d="M-4 1Q0-1 4 1Q4 11-2 7Q-4 6-4 1Z" fill="#ff9b92"/>
            <path d="M-7-1Q-4 5 0-1Q4 4 7-1" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
            <g transform="translate(108 113) scale(.84 .87)">{ribbon}</g>
            <g transform="translate(54 106) rotate(20)">
            <path d="M-9 4C-14-10 9-13 10-1Q10 9 0 8" fill="#fffaf1"/>
            </g>
        </>
    }
}

export function Side({species,ribbon,walking,eyewear}:Props & {eyewear?:ReactNode}) {
    switch (species) {
        case 'cat': {
            const tail=<>
            <path d="M54 118C30 125 23 114 27 97C30 84 13 84 12 98Q9 144 58 132Z"/>
            <path d="M14 99Q20 103 25 100L24 108Q19 110 14 106Z" fill="#eeb479" stroke="none"/>
            </>
            const chest=<><path d="M52 81C28 99 24 135 66 136Q128 141 108 86Z"/>
            <ellipse cx="95" cy="115" rx="17" ry="16" fill="#fff9ed" stroke="none"/>
            </>
            const head=<>
            <path d="M81 36L104 21Q111 18 111 42"/>
            <path d="M94 35L105 27L105 42Z" fill="#ffa6a2" stroke="none"/>
            <path d="M37 55L40 25Q42 15 51 22L74 33C108 29 128 47 130 65C143 92 117 100 82 100Q14 101 37 55Z"/>
            <path d="M35 81C48 99 115 100 131 77Q127 98 82 98Q47 98 35 81Z" fill="#f4d6bd" stroke="none"/>
            <path d="M46 44L47 27L63 37Z" fill="#ffa6a2" stroke="none"/>
            <path d="M95 36Q100 53 105 39L109 41Q116 54 116 46Q106 38 95 36Z" fill="#eeb479" stroke="none"/>
            <ellipse cx="85" cy="77" rx="11" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(101 65)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(120 72) scale(.81 .86)">
            <path d="M-4 1Q0-1 4 1Q4 11-2 7Q-4 6-4 1Z" fill="#ff9b92"/>
            <path d="M-7-1Q-4 5 0-1Q4 4 7-1" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
            <path d="M66 71L48 68M66 77L49 81" strokeWidth="2.8" stroke="#53362c" fill="none"/>
        </>
            if (walking) return <OnPaws species={species} tail={tail} chest={chest} head={eyewear ? <>{head}{eyewear}</> : head} ribbon={ribbon}/>
            return <>{tail}<path d="M97 115Q112 106 116 121L110 132H97Z"/>
            <g data-step="1">
            <g transform="translate(114 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="8" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            {chest}<g transform="translate(102 109) scale(.57 .8)">{ribbon}</g>
<g data-step="0">
            <g transform="translate(77 131) rotate(26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <g transform="translate(8 0) rotate(-12 67 107)">
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>{head}</>
        }
        case 'dog': {
            const tail=<>
            <path d="M57 111Q34 118 28 102C23 89 8 97 15 111Q26 136 57 126Z" fill="#eeb479"/>
            <path d="M16 106Q20 102 26 103Q18 90 16 106" fill="#fffaf1" stroke="none"/>
            </>
            const chest=<><path d="M52 81C28 99 24 135 66 136Q128 141 108 86Z"/>
            <ellipse cx="95" cy="115" rx="17" ry="16" fill="#fff9ed" stroke="none"/>
            </>
            const head=<>
            <path d="M33 69C30 43 55 30 83 30C113 30 129 47 130 65C146 89 119 100 85 100Q31 101 33 69Z"/>
            <path d="M35 81C48 99 115 100 131 77Q127 98 82 98Q47 98 35 81Z" fill="#f4d6bd" stroke="none"/>
            <g transform="translate(11 -1) rotate(6 55 48)">
            <path d="M63 38C46 21 24 47 20 67Q17 93 42 86Q57 80 57 54" fill="#eeb479"/>
            <path d="M25 72Q28 86 45 76Q28 95 25 72Z" fill="#da945b" stroke="none"/>
            </g>
            <ellipse cx="86" cy="79" rx="10" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(101 70)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(120 74) scale(.81 1)">
            <ellipse cx="-1" cy="1" rx="12" ry="9" fill="#fffaf1" stroke="none"/>
            <path d="M-4 -3C-6 -7 5 -7 4 -3Q0 3-4 -3" fill="#492820" stroke="none"/>
            <path d="M0-1V1M-6 2Q-4 6 0 1Q3 5 5 2" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
        </>
            if (walking) return <OnPaws species={species} tail={tail} chest={chest} head={eyewear ? <>{head}{eyewear}</> : head} ribbon={ribbon}/>
            return <>{tail}<path d="M97 115Q112 106 116 121L110 132H97Z"/>
            <g data-step="1">
            <g transform="translate(114 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="8" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            {chest}<g transform="translate(102 109) scale(.57 .8)">{ribbon}</g>
<g data-step="0">
            <g transform="translate(77 131) rotate(26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <g transform="translate(8 0) rotate(-12 67 107)">
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>{head}</>
        }
        case 'hamster': {
            const tail=<>
            <ellipse cx="40" cy="117" rx="9" ry="8" fill="#fffaf1"/>
            </>
            const chest=<><path d="M54 86C23 108 34 140 76 137Q129 137 107 86Z"/>
            <ellipse cx="95" cy="115" rx="17" ry="16" fill="#fff9ed" stroke="none"/>
            </>
            const head=<>
            <ellipse cx="97" cy="40" rx="13" ry="12"/>
            <path d="M35 58Q33 55 39 51C26 30 52 16 68 36Q117 26 127 57Q135 62 132 67C151 94 117 103 80 101Q18 103 27 73Q22 66 35 58Z"/>
            <path d="M30 79Q49 103 134 80Q125 100 80 99Q34 99 30 79" fill="#f4d6bd" stroke="none"/>
            <path d="M44 47Q39 29 59 40Q51 41 44 47" fill="#ffa6a2" stroke="none"/>
            <ellipse cx="81" cy="79" rx="14" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(101 66)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(120 72) scale(.81 .86)">
            <path d="M-4 1Q0-1 4 1Q4 11-2 7Q-4 6-4 1Z" fill="#ff9b92"/>
            <path d="M-7-1Q-4 5 0-1Q4 4 7-1" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
        </>
            if (walking) return <OnPaws species={species} tail={tail} chest={chest} head={eyewear ? <>{head}{eyewear}</> : head} ribbon={ribbon}/>
            return <>{tail}<path d="M97 115Q112 106 116 121L110 132H97Z"/>
            <g data-step="1">
            <g transform="translate(114 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="8" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            {chest}<g transform="translate(102 109) scale(.57 .8)">{ribbon}</g>
<g data-step="0">
            <g transform="translate(77 131) rotate(26)">
            <ellipse cx="0" cy="0" rx="10" ry="11" fill="#ffc7a6"/>
            </g>
            </g>
            <g transform="translate(8 0) rotate(-12 67 107)">
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>{head}</>
        }
        case 'bear': {
            const tail=<>
            <ellipse cx="40" cy="112" rx="12" ry="11" fill="#eeb479"/>
            </>
            const chest=<><path d="M44 82Q8 136 76 139Q139 141 107 82Z"/>
            <ellipse cx="95" cy="115" rx="17" ry="16" fill="#fff9ed" stroke="none"/>
            </>
            const head=<>
            <ellipse cx="97" cy="43" rx="18" ry="18"/>
            <ellipse cx="97" cy="43" rx="10" ry="10" fill="#eeb479" stroke="none"/>
            <path d="M30 73C29 47 53 33 83 33C114 33 133 52 133 74Q135 102 81 102Q25 102 30 73Z"/>
            <path d="M34 82Q76 111 130 81Q119 101 79 100Q44 99 34 82" fill="#f4d6bd" stroke="none"/>
            <ellipse cx="55" cy="43" rx="18" ry="18"/>
            <ellipse cx="55" cy="43" rx="10" ry="10" fill="#eeb479" stroke="none"/>
            <ellipse cx="86" cy="81" rx="10" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(101 71)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(119 76) scale(.81 1)">
            <ellipse cx="-1" cy="1" rx="12" ry="9" fill="#ffe1b5" stroke="none"/>
            <path d="M-4 -3C-6 -7 5 -7 4 -3Q0 3-4 -3" fill="#492820" stroke="none"/>
            <path d="M0-1V1M-6 2Q-4 6 0 1Q3 5 5 2" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
        </>
            if (walking) return <OnPaws species={species} tail={tail} chest={chest} head={eyewear ? <>{head}{eyewear}</> : head} ribbon={ribbon}/>
            return <>{tail}<path d="M97 115Q112 106 116 121L110 132H97Z"/>
            <g data-step="1">
            <g transform="translate(114 126) rotate(26)">
            <ellipse cx="0" cy="0" rx="11" ry="15"/>
            <ellipse cx="1" cy="1" rx="6" ry="9" fill="#ffc7a6" stroke="none"/>
            </g>
            </g>
            {chest}<g transform="translate(102 109) scale(.57 .8)">{ribbon}</g>
<g data-step="0">
            <g transform="translate(77 128) rotate(26)">
            <ellipse cx="0" cy="0" rx="14" ry="15"/>
            <ellipse cx="1" cy="1" rx="9" ry="9" fill="#ffc7a6" stroke="none"/>
            </g>
            </g>
            <g transform="translate(8 0) rotate(-12 67 107)">
            <path d="M56 102C59 93 75 96 79 102Q82 113 63 115Q51 115 56 102Z"/>
            </g>{head}</>
        }
        case 'mochi': {
            const tail=<></>
            const chest=<></>
            const head=<><path d="M22 100C22 81 37 80 42 66C55 31 108 32 123 66C130 81 141 83 141 103Q141 133 82 133Q19 133 22 100Z" fill="#fffaf1"/>
            <path d="M24 103Q41 140 139 108Q136 131 82 131Q28 131 24 103" fill="#f6dfc9" stroke="none"/>
            <ellipse cx="59" cy="61" rx="3.5" ry="3" fill="white" stroke="none"/>
            <ellipse cx="53" cy="68" rx="2" ry="2" fill="white" stroke="none"/>
            <ellipse cx="93" cy="99" rx="11" ry="6.8" data-blush="" fill="#ff9d98" stroke="none"/>
            <g transform="translate(108 86)">
            <ellipse cx="0" cy="0" rx="5.45" ry="6.35" fill="#492820" stroke="none"/>
            <ellipse cx="1" cy="-2" rx="2.15" ry="2.15" fill="white" stroke="none"/>
            <ellipse cx="-1.7" cy="2.6" rx="1.05" ry="1.05" fill="#fff0cf" stroke="none"/>
            </g>
            <g transform="translate(126 91) scale(.81 .86)">
            <path d="M-4 1Q0-1 4 1Q4 11-2 7Q-4 6-4 1Z" fill="#ff9b92"/>
            <path d="M-7-1Q-4 5 0-1Q4 4 7-1" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            </g>
            </>
            if (walking) return <g transform="translate(0 10)">{head}<g transform="translate(121 113) scale(.55 .87)">{ribbon}</g>
            <g transform="translate(68 106) rotate(20)">
            <path d="M-9 4C-14-10 9-13 10-1Q10 9 0 8" fill="#fffaf1"/>
            </g>
            </g>
            return <>{tail}
            <g data-step="0">
            <ellipse cx="87" cy="134" rx="10" ry="9" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="119" cy="129" rx="9" ry="10" fill="#ffc7a6"/>
            </g>
            {chest}{head}<g transform="translate(121 113) scale(.55 .87)">{ribbon}</g>
            <g transform="translate(68 106) rotate(20)">
            <path d="M-9 4C-14-10 9-13 10-1Q10 9 0 8" fill="#fffaf1"/>
            </g>
        </>
        }
    }
}

export function Back({species,item}:Props) {
    switch (species) {
        case 'cat': return <>
            <g data-step="0">
            <ellipse cx="56" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="104" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g>
            <path d="M32 54 30 24Q30 12 40 18L64 32Q80 29 96 32L120 17Q130 12 130 24L128 54C144 89 121 100 80 100C39 100 16 89 32 54Z"/>
            <path d="M53 36Q55 47 63 51L67 34Q80 53 92 34L99 49Q105 45 106 34Q79 26 53 36Z" fill="#eeb479" stroke="none"/>
            <path d="M35 69l-15-1m15 8-13 4M125 69l15-1m-15 8 13 4" strokeWidth="2.8" stroke="#53362c" fill="none"/>
            <g transform="translate(160 0) scale(-1 1)">{item}</g>
            </g>
            <g>
            <ellipse cx="45" cy="102" rx="10" ry="12"/>
            <ellipse cx="115" cy="102" rx="10" ry="12"/>
            <path d="M49 96Q80 105 111 96C128 129 112 136 80 136C48 136 32 129 49 96Z"/>
            <path d="M44 117C52 133 108 133 116 117C113 140 47 140 44 117Z" fill="#f4d6bd" stroke="none"/>
            <g>
            <path d="M78 126C96 138 135 135 135 111C135 99 120 99 120 111Q119 124 87 114C78 111 72 120 78 126Z"/>
            <path d="M121 111Q127 116 133 112L132 118Q126 121 119 116Z" fill="#eeb479" stroke="none"/>
            <path d="M110 119Q112 125 118 128L111 130Q105 126 104 120Z" fill="#eeb479" stroke="none"/>
            </g>
            </g>
        </>
        case 'dog': return <>
            <g data-step="0">
            <ellipse cx="56" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="104" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g>
            <path d="M29 60Q26 28 80 28Q133 28 131 60Q148 100 80 100Q12 100 29 60Z"/>
            <path d="M55 34C41 19 8 54 17 76Q25 92 40 76Q47 65 47 51" fill="#eeb479"/>
            <path d="M105 34C119 19 152 54 143 76Q135 92 120 76Q113 65 113 51" fill="#eeb479"/>
            <g transform="translate(160 0) scale(-1 1)">{item}</g>
            </g>
            <g>
            <ellipse cx="45" cy="102" rx="10" ry="12"/>
            <ellipse cx="115" cy="102" rx="10" ry="12"/>
            <path d="M49 96Q80 105 111 96C128 129 112 136 80 136C48 136 32 129 49 96Z"/>
            <path d="M44 117C52 133 108 133 116 117C113 140 47 140 44 117Z" fill="#f4d6bd" stroke="none"/>
            <g>
            <path d="M77 126Q97 138 113 120C124 105 108 97 103 108Q99 119 85 114Q72 111 77 126Z" fill="#eeb479"/>
            <path d="M104 110Q110 117 116 114Q119 105 111 105Q106 105 104 110" fill="#fffaf1" stroke="none"/>
            </g>
            </g>
        </>
        case 'hamster': return <>
            <g data-step="0">
            <ellipse cx="56" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="104" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g>
            <path d="M36 54C24 32 50 18 65 36Q79 31 95 36C110 18 136 32 124 54Q133 64 130 72Q141 101 80 101Q19 101 30 72Q27 64 36 54Z"/>
            <path d="M64 37Q80 31 96 37Q96 57 80 58Q64 57 64 37Z" fill="#f7d8ae" stroke="none"/>
            <g transform="translate(160 0) scale(-1 1)">{item}</g>
            </g>
            <g>
            <ellipse cx="45" cy="102" rx="10" ry="12"/>
            <ellipse cx="115" cy="102" rx="10" ry="12"/>
            <path d="M49 96Q80 105 111 96C128 129 112 136 80 136C48 136 32 129 49 96Z"/>
            <path d="M44 117C52 133 108 133 116 117C113 140 47 140 44 117Z" fill="#f4d6bd" stroke="none"/>
            <g>
            <ellipse cx="80" cy="121" rx="9" ry="8" fill="#fffaf1"/>
            </g>
            </g>
        </>
        case 'bear': return <>
            <g data-step="0">
            <ellipse cx="56" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="104" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g>
            <ellipse cx="43" cy="43" rx="18" ry="18"/>
            <ellipse cx="117" cy="43" rx="18" ry="18"/>
            <path d="M27 73C27 44 48 31 80 31S133 44 133 73Q135 101 80 101Q25 101 27 73Z"/>
            <g transform="translate(160 0) scale(-1 1)">{item}</g>
            </g>
            <g>
            <ellipse cx="45" cy="102" rx="10" ry="12"/>
            <ellipse cx="115" cy="102" rx="10" ry="12"/>
            <path d="M49 96Q80 105 111 96C128 129 112 136 80 136C48 136 32 129 49 96Z"/>
            <path d="M44 117C52 133 108 133 116 117C113 140 47 140 44 117Z" fill="#f4d6bd" stroke="none"/>
            <g>
            <ellipse cx="80" cy="121" rx="11" ry="10" fill="#eeb479"/>
            </g>
            </g>
        </>
        case 'mochi': return <>
            <g data-step="0">
            <ellipse cx="56" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g data-step="1">
            <ellipse cx="104" cy="134" rx="11" ry="8" fill="#ffc7a6"/>
            </g>
            <g>
            <ellipse cx="23" cy="95" rx="10" ry="12" fill="#fffaf1"/>
            <ellipse cx="137" cy="95" rx="10" ry="12" fill="#fffaf1"/>
            <g>
            <path d="M18 99Q19 86 34 75C43 33 109 29 126 75Q148 92 140 112Q134 133 80 133Q12 133 18 99Z" fill="#fffaf1"/>
            <path d="M21 106Q33 131 80 129Q124 129 139 107Q135 132 80 132Q24 132 21 106Z" fill="#f6dfc9" stroke="none"/>
            <path d="M46 68q2-7 9-7q6 2-3 9q-7 5-6-2M41 78a2.4 2.4 0 1 0 .1-.1" fill="white" stroke="none"/>
            <g transform="translate(160 0) scale(-1 1)">{item}</g>
            </g>
            </g>
        </>
    }
}
