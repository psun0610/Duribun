import type { ReactNode } from 'react'
import type { PetSpecies as Species } from '../../types'
import { animals, ornaments, type Ornament } from './const/pet.const'
import styles from './PetArt.module.scss'

export type { Species }

// 두리-종합 원화. 부위별 좌표와 애니메이션 변환을 분리한다.
const body = <>
        <g className={styles.wave}>
        <path d="M92 90Q112 64 120 77Q129 86 107 105L94 108Z"/>
        <path d="M112 84l3-3" stroke="#ffc7a6" strokeWidth="6"/></g>
        <path d="M39 79C25 99 20 119 36 127Q54 136 91 131C118 128 114 100 97 82Z"/>
        <path d="M55 120Q59 98 80 98T103 119Q99 128 80 129T55 120" fill="#fff9ed" stroke="none"/>
        <g>
        <ellipse cx="51" cy="126" rx="9" ry="12" fill="#ffc6a7" transform="rotate(25 51 126)"/></g>
        <g>
        <ellipse cx="99" cy="124" rx="10" ry="11" fill="#ffc6a7" transform="rotate(33 99 124)"/></g>
</>
const paw = <>
        <g><path d="M43 101q6-9 14-3q10-4 12 6q1 11-21 13q-14 1-5-16Z"/></g>
</>
const shade = <>
        <path d="M21 74C36 97 102 91 115 74Q106 96 67 94Q30 95 21 74" fill="#f4d6bd" stroke="none"/>
</>
const muzzle = <>
        <path d="M-4 -2C-5 -5 5 -5 4 -2Q0 4 -4 -2" fill="#492820" stroke="none"/>
        <path d="M0 0v2M-6 3Q-3 7 0 2Q3 7 6 3" fill="none" strokeWidth="2.65"/>
</>
const eye = (x:number, y:number, stage:number) => (
    <g transform={`translate(${x} ${y})`} stroke="none">
        <g className={styles.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage >= 3 ? 2.2 : 1.9} fill="white"/>
            {stage >= 10 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
        </g>
    </g>
)
const smile = (x:number, y:number, stage:number) => stage >= 20 &&
    <path transform={`translate(${x} ${y})`} d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>

const faces: Record<Species,(stage:number, blush:string)=>ReactNode> = {
    dog: (stage, blush) => <>
        <g transform="translate(10 5)">
        <path d="M39 117C9 133 -2 103 10 96C22 91 14 115 39 104Z" fill="#eeb479"/>
        {body}
        <g transform="translate(-3 4) rotate(-3)">
        <path d="M88 35Q120 22 129 63Q131 83 110 73Z" fill="#eeb479"/>
        <path d="M21 61C23 36 44 23 73 26C101 25 113 44 116 60C135 84 106 96 72 96C27 99 9 84 21 61Z" fill="#fff1d8"/>
        {shade}<path d="M46 33C39 20 18 35 10 53C-3 82 17 88 29 74Q35 66 38 49" fill="#eeb479"/>
        <path d="M13 65Q13 76 25 71Q12 86 9 68Z" fill="#da945b" stroke="none"/>
        <ellipse cx="45" cy="73" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="107" cy="73" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(55,66,stage)}
        {eye(97,66,stage)}
        <g transform="translate(76 68)">
        <ellipse cx="0" cy="2" rx="13" ry="8.5" fill="#fff9ed" stroke="none"/>
        {smile(0,1,stage)}
        {muzzle}</g></g>
        {paw}</g>
    </>,
    cat: (stage, blush) => <>
        <g transform="translate(10 5)">
        <path d="M40 125C16 143 -7 120 1 94C6 80 19 86 15 99Q10 120 36 111Z" fill="#fff1d8"/>
        <path d="M3 100Q9 105 13 102L12 110Q6 110 2 108Z" fill="#eeb479" stroke="none"/>
        {body}
        <g transform="translate(-1 3) rotate(-3)">
        <path d="M24 55L23 23Q24 12 33 17L58 32Q70 29 84 32L105 15Q113 11 114 22L112 52C130 90 105 97 68 96Q5 99 24 55Z" fill="#fff1d8"/>
        {shade}<path d="M31 45L30 24L48 36ZM94 36L107 23L106 44Z" fill="#ffa6a2" stroke="none"/>
        <path d="M56 34Q62 54 67 33L71 33Q76 50 81 34Q69 31 56 34" fill="#eeb479" stroke="none"/>
        <ellipse cx="42" cy="72" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="104" cy="72" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(52,59,stage)}
        {eye(94,59,stage)}
        <g transform="translate(74 66)">
        {smile(0,0,stage)}<path d="M-8 0Q-5 7 0 0Q4 7 8 0" fill="none" strokeWidth="3.2"/></g>
        <path d="M31 67l-18 -3M31 74l-16 4M110 67l15 -4M110 74l14 4" fill="none" strokeWidth="2.6"/></g>
        {paw}</g>
    </>,
    hamster: (stage, blush) => <>
        <g transform="translate(10 5)">
        {body}
        <g>
        <path d="M25 50C13 29 37 14 53 32Q68 26 84 30C105 9 122 34 110 49Q122 58 117 68C130 96 82 99 56 96Q10 96 17 73Q11 68 20 61Q15 59 25 50Z"/>
        <path d="M31 44Q24 24 46 36M92 34Q111 24 105 43" fill="#ffa6a2" stroke="none"/>
        <path d="M21 77Q39 98 114 81Q105 96 64 95Q26 95 21 77" stroke="none" fill="#f4d6bd"/>
        <g stroke="none" fill={blush}>
        <ellipse cx="43" cy="73" rx="12" ry="8"/>
        <ellipse cx="106" cy="70" rx="10" ry="8"/></g>
        {eye(53,62,stage)}
        {eye(96,59,stage)}
        {smile(77,65,stage)}<path d="M69 66q4 7 8-1q5 6 8-1" fill="none"/></g>
        {paw}</g>
    </>,
    bear: (stage, blush) => <>
        <g transform="translate(10 5)">
        <ellipse cx="65" cy="104" rx="46" ry="32" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="69" cy="113" rx="28" ry="21" fill="#fff9ed" stroke="none"/>
        <g className={styles.wave}>
        <path d="M96 99Q104 67 125 73Q140 84 107 112" fill="#fff1d8"/>
        <ellipse cx="120" cy="85" rx="6" ry="7" fill="#ffc6a7" stroke="none"/></g>
        <g transform="translate(-2 3) rotate(-3)">
        <ellipse cx="31" cy="39" rx="18" ry="18" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="104" cy="39" rx="18" ry="18" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="31" cy="39" rx="10" ry="10" fill="#eeb479" stroke="none"/>
        <ellipse cx="104" cy="39" rx="10" ry="10" fill="#eeb479" stroke="none"/>
        <path d="M15 68C14 41 39 27 68 27C99 26 121 44 121 67Q125 98 68 98Q11 99 15 68Z" fill="#fff1d8"/>
        {shade}<ellipse cx="40" cy="74" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="102" cy="74" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(50,67,stage)}
        {eye(92,67,stage)}
        <g transform="translate(71 69)">
        <ellipse cx="0" cy="2" rx="13" ry="8.5" fill="#ffe2bb" stroke="none"/>
        {smile(0,1,stage)}
        {muzzle}</g></g>
        <g transform="translate(28 106) rotate(-22)">
        <ellipse cx="0" cy="0" rx="14" ry="10" fill="#fff1d8" strokeWidth="3.5"/></g>
        <g transform="translate(37 123) rotate(-23)">
        <ellipse cx="0" cy="0" rx="16" ry="16" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="0" cy="1" rx="10" ry="10" fill="#ffc6a7" stroke="none"/></g>
        <g transform="translate(98 123) rotate(23)">
        <ellipse cx="0" cy="0" rx="16" ry="16" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="0" cy="1" rx="10" ry="10" fill="#ffc6a7" stroke="none"/></g></g>
    </>,
    mochi: (stage, blush) => <>
        <g transform="translate(54 133) rotate(24)">
        <ellipse cx="0" cy="0" rx="9" ry="10" fill="#ffc6a7" strokeWidth="3.5"/></g>
        <g transform="translate(108 131) rotate(-32)">
        <ellipse cx="0" cy="0" rx="9" ry="10" fill="#ffc6a7" strokeWidth="3.5"/></g>
        <g className={styles.wave}>
        <g transform="translate(137 84) rotate(30)">
        <path d="M-8 13C-15 -4 -7 -15 2 -13Q17 -10 8 15Z" fill="#fffaf1"/></g></g>
        <path d="M17 97C17 82 32 77 36 64C48 33 104 31 119 66C125 80 140 80 140 103C140 126 110 132 78 132C45 132 14 126 17 97Z" fill="#fffaf1"/>
        <path d="M19 100C28 129 123 132 138 101C138 142 14 138 19 100" fill="#f6dfc9" stroke="none"/>
        <g transform="translate(84 87) rotate(-5)">
        <ellipse cx="-33" cy="8" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="33" cy="8" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(-21,0,stage)}
        {eye(21,0,stage)}
        <g transform="translate(0 4)">
        {smile(0,0,stage)}<path d="M-8 0Q-5 7 0 0Q4 7 8 0" fill="none" strokeWidth="3.2"/></g></g>
        <g transform="translate(46 108) rotate(27)">
        <path d="M-8 4C-13 -9 9 -12 9 -1Q9 7 0 7" fill="#fffaf1" strokeWidth="3.2"/></g>
        <g transform="translate(55 62)">
        <ellipse cx="0" cy="0" rx="3.5" ry="2.8" fill="white" stroke="none"/>
        <ellipse cx="-6" cy="6" rx="1.7" ry="1.6" fill="white" stroke="none"/></g>
    </>,
}

const items = {
    berry: <>
        <path d="M-10 5L-18 8Q-23 9 -22 5L-13 -3" fill="#ffce87"/>
        <path d="M0 19C-8 19 -19 3 -15 -6C-12 -15 12 -15 15 -6C19 3 8 19 0 19Z" fill="#ff7778"/>
        <path d="M-1 -11Q-2 -21 4 -19Q7 -18 4 -12Q12 -17 15 -10Q13 -6 6 -7Q3 2 -2 -6Q-12 -1 -14 -9Q-12 -14 -1 -11Z" fill="#a3cd87"/>
        <path d="M-8 0v1M6 0v1M0 8v1" stroke="#fff3bd" strokeWidth="3.3"/>
    </>,
    daisy: <>
        <path d="M-5-11C-5-22 7-22 6-11C15-18 22-7 13-2C24 3 17 14 9 10C11 21-2 23-3 12C-10 21-20 12-12 5C-23 5-22-9-11-6C-18-14-8-20-5-11Z" fill="#fffffa"/>
        <circle r="7.4" fill="#ffca4f" strokeWidth="2.5"/>
        <path d="M-3-2l2-1" stroke="#fff6b5" strokeWidth="2.5"/>
    </>,
    sprout: <>
        <path d="M0 3Q2-5-2-12" strokeWidth="4.4" fill="none"/>
        <path d="M0-9Q-15-5-20-18Q-21-21-16-21Q-3-22 0-9Z" fill="#bcdf74"/>
        <path d="M0-9C1-20 11-26 21-24C22-13 13-5 0-9Z" fill="#84cd83"/>
        <path d="M10-17l4-2M-10-16l-3-1" stroke="#ecffbb" strokeWidth="2.5"/>
    </>,
    crown: <>
        <path d="M-16 2L-21-17L-9-11L0-23L9-11L21-17L16 2Q0-1-16 2Z" fill="#ffcf48"/>
        <path d="M-14-3Q0-5 14-3" fill="none" stroke="#ed9d40" strokeWidth="3"/>
        <g fill="#ffe78a" strokeWidth="2.6"><circle cx="-21" cy="-17" r="3"/><circle cy="-23" r="3"/><circle cx="21" cy="-17" r="3"/></g>
        <path d="M0-14L4-9L0-5L-4-9Z" fill="#ff8078" strokeWidth="2.2"/>
    </>,
}

const shared = {strokeLinecap:'round', strokeLinejoin:'round', fill:'#fff1d8', stroke:'#53362c'} as const

export const OrnamentIcon = ({item}:{item:Ornament}) => item === 'none' ? null :
    <svg {...shared} viewBox={ornaments[item].anchor === 'top' ? '-27 -39 54 54' : '-27 -27 54 54'}
        strokeWidth="3" aria-hidden="true">{items[item]}</svg>

const accessory = (species:Species, item:Ornament) => {
    if (item === 'none') return null
    const anchor = ornaments[item].anchor
    const [x,y,angle] = animals[species][anchor]
    const size = anchor === 'pin' ? .86 : .91
    return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} strokeWidth="3">{items[item]}</g>
}

interface Props {
    species: Species
    count: number
    item?: Ornament
    motion?: boolean
    jump?: boolean
}

export const PetArt = ({species,count,item='none',motion=true,jump=false}: Props) => {
    const [x,y] = animals[species].chest
    const blush = count >= 20 ? '#ff948e' : count >= 10 ? '#ffa49a' : count >= 3 ? '#ffada1' : '#ffb3a7'
    return <svg {...shared} className={motion ? styles.art+' '+styles.live : styles.art}
        viewBox="0 0 160 160" aria-hidden="true" focusable="false" strokeWidth="3.5">
        <g className={jump ? styles.jump : undefined}>
            {faces[species](count,blush)}
            {count >= 10 && <g transform={`translate(${x} ${y}) rotate(-3)`} strokeWidth="2.3">
                <path fill={count >= 20 ? '#ffce57' : '#ff93a9'} d="M0 -2Q-15 -15 -15 -6L-15 5Q-15 12 0 3Q15 12 15 5L15 -6Q15 -15 0 -2Z"/>
                <path d="M-9 -1L-4 0M9 -1L4 0" strokeWidth="1.8"/>
                {count >= 20 ? <path d="M0 6C-15 -2 -5 -10 0 -5C5 -10 15 -2 0 6Z" fill="#ff7490"/> : <circle r="4" fill="#ffdbb4"/>}
            </g>}
            {accessory(species,item)}
        </g>
    </svg>
}
