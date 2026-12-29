import type { ReactNode } from 'react'
import type { PetSpecies as Species } from '../../types'
import { animals, ornaments, stageFor, type Ornament, type Pose } from './const/pet.const'
import { SnackBite, type SnackOrigin } from './Biscuit'
import { Stride } from './Stride'
import { isCamera, travelIcons, TravelGear } from './TravelGear'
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
        <path className={styles.pleased} d="M-6 1Q0 -7 6 1" fill="none" stroke="#492820" strokeWidth="3.6"/>
        <g className={styles.eye}>
            <ellipse rx="5.3" ry="6.3" fill="#492820"/>
            <circle cx="1" cy="-2" r={stage >= 2 ? 2.35 : 1.9} fill="white"/>
            {stage >= 3 && <circle cx="-1.6" cy="2.7" r="1" fill="#fff0cf"/>}
        </g>
    </g>
)
const smile = (x:number, y:number, stage:number) => stage >= 2 &&
    <path transform={`translate(${x} ${y})`} d="M-4 3Q0 1 4 3C4 12 -4 12 -4 3Z" fill="#ff9b92" strokeWidth="2.4"/>

const faces: Record<Species,(stage:number, blush:string)=>ReactNode> = {
    dog: (stage, blush) => <>
        <g transform="translate(10 5)">
        <g className={styles.seated}>
        <path d="M39 117C9 133 -2 103 10 96C22 91 14 115 39 104Z" fill="#eeb479"/>
        {body}
        </g>
        <g className={styles.head}>
        <g transform="translate(-3 4) rotate(-3)">
        <path d="M88 35Q120 22 129 63Q131 83 110 73Z" fill="#eeb479"/>
        <path d="M21 61C23 36 44 23 73 26C101 25 113 44 116 60C135 84 106 96 72 96C27 99 9 84 21 61Z" fill="#fff1d8"/>
        {shade}<path d="M46 33C39 20 18 35 10 53C-3 82 17 88 29 74Q35 66 38 49" fill="#eeb479"/>
        <path d="M13 65Q13 76 25 71Q12 86 9 68Z" fill="#da945b" stroke="none"/>
        <g>
        <ellipse cx="45" cy="73" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="107" cy="73" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(55,66,stage)}
        {eye(97,66,stage)}
        <g transform="translate(76 68)">
        <ellipse cx="0" cy="2" rx="13" ry="8.5" fill="#fff9ed" stroke="none"/>
        {smile(0,1,stage)}
        {muzzle}</g></g></g>
        </g>
        <g className={styles.seated}>
        {paw}
        </g></g>
    </>,
    cat: (stage, blush) => <>
        <g transform="translate(10 5)">
        <g className={styles.seated}>
        <path d="M40 125C16 143 -7 120 1 94C6 80 19 86 15 99Q10 120 36 111Z" fill="#fff1d8"/>
        <path d="M3 100Q9 105 13 102L12 110Q6 110 2 108Z" fill="#eeb479" stroke="none"/>
        {body}
        </g>
        <g className={styles.head}>
        <g transform="translate(-1 3) rotate(-3)">
        <path d="M24 55L23 23Q24 12 33 17L58 32Q70 29 84 32L105 15Q113 11 114 22L112 52C130 90 105 97 68 96Q5 99 24 55Z" fill="#fff1d8"/>
        {shade}<path d="M31 45L30 24L48 36ZM94 36L107 23L106 44Z" fill="#ffa6a2" stroke="none"/>
        <path d="M56 34Q62 54 67 33L71 33Q76 50 81 34Q69 31 56 34" fill="#eeb479" stroke="none"/>
        <g>
        <ellipse cx="42" cy="72" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="104" cy="72" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(52,59,stage)}
        {eye(94,59,stage)}
        <g transform="translate(74 66)">
        {smile(0,0,stage)}<path d="M-8 0Q-5 7 0 0Q4 7 8 0" fill="none" strokeWidth="3.2"/></g>
        <path d="M31 67l-18 -3M31 74l-16 4M110 67l15 -4M110 74l14 4" fill="none" strokeWidth="2.6"/></g></g>
        </g>
        <g className={styles.seated}>
        {paw}
        </g></g>
    </>,
    hamster: (stage, blush) => <>
        <g transform="translate(10 5)">
        <g className={styles.seated}>
        {body}
        </g>
        <g className={styles.head}>
        <g>
        <path d="M25 50C13 29 37 14 53 32Q68 26 84 30C105 9 122 34 110 49Q122 58 117 68C130 96 82 99 56 96Q10 96 17 73Q11 68 20 61Q15 59 25 50Z"/>
        <path d="M31 44Q24 24 46 36M92 34Q111 24 105 43" fill="#ffa6a2" stroke="none"/>
        <path d="M21 77Q39 98 114 81Q105 96 64 95Q26 95 21 77" stroke="none" fill="#f4d6bd"/>
        <g>
        <g stroke="none" fill={blush}>
        <ellipse cx="43" cy="73" rx="12" ry="8"/>
        <ellipse cx="106" cy="70" rx="10" ry="8"/></g>
        {eye(53,62,stage)}
        {eye(96,59,stage)}
        {smile(77,65,stage)}<path d="M69 66q4 7 8-1q5 6 8-1" fill="none"/></g></g>
        </g>
        <g className={styles.seated}>
        {paw}
        </g></g>
    </>,
    bear: (stage, blush) => <>
        <g transform="translate(10 5)">
        <g className={styles.seated}>
        <ellipse cx="65" cy="104" rx="46" ry="32" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="69" cy="113" rx="28" ry="21" fill="#fff9ed" stroke="none"/>
        <g className={styles.wave}>
        <path d="M96 99Q104 67 125 73Q140 84 107 112" fill="#fff1d8"/>
        <ellipse cx="120" cy="85" rx="6" ry="7" fill="#ffc6a7" stroke="none"/></g>
        </g>
        <g className={styles.head}>
        <g transform="translate(-2 3) rotate(-3)">
        <ellipse cx="31" cy="39" rx="18" ry="18" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="104" cy="39" rx="18" ry="18" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="31" cy="39" rx="10" ry="10" fill="#eeb479" stroke="none"/>
        <ellipse cx="104" cy="39" rx="10" ry="10" fill="#eeb479" stroke="none"/>
        <path d="M15 68C14 41 39 27 68 27C99 26 121 44 121 67Q125 98 68 98Q11 99 15 68Z" fill="#fff1d8"/>
        {shade}<g>
        <ellipse cx="40" cy="74" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="102" cy="74" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(50,67,stage)}
        {eye(92,67,stage)}
        <g transform="translate(71 69)">
        <ellipse cx="0" cy="2" rx="13" ry="8.5" fill="#ffe2bb" stroke="none"/>
        {smile(0,1,stage)}
        {muzzle}</g></g></g>
        </g>
        <g className={styles.seated}>
        <g transform="translate(28 106) rotate(-22)">
        <ellipse cx="0" cy="0" rx="14" ry="10" fill="#fff1d8" strokeWidth="3.5"/></g>
        <g transform="translate(37 123) rotate(-23)">
        <ellipse cx="0" cy="0" rx="16" ry="16" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="0" cy="1" rx="10" ry="10" fill="#ffc6a7" stroke="none"/></g>
        <g transform="translate(98 123) rotate(23)">
        <ellipse cx="0" cy="0" rx="16" ry="16" fill="#fff1d8" strokeWidth="3.5"/>
        <ellipse cx="0" cy="1" rx="10" ry="10" fill="#ffc6a7" stroke="none"/></g></g></g>
    </>,
    mochi: (stage, blush) => <>
        <g className={styles.seated}>
        <g transform="translate(54 133) rotate(24)">
        <ellipse cx="0" cy="0" rx="9" ry="10" fill="#ffc6a7" strokeWidth="3.5"/></g>
        <g transform="translate(108 131) rotate(-32)">
        <ellipse cx="0" cy="0" rx="9" ry="10" fill="#ffc6a7" strokeWidth="3.5"/></g>
        <g className={styles.wave}>
        <g transform="translate(137 84) rotate(30)">
        <path d="M-8 13C-15 -4 -7 -15 2 -13Q17 -10 8 15Z" fill="#fffaf1"/></g></g>
        </g>
        <g className={styles.head}>
        <path d="M17 97C17 82 32 77 36 64C48 33 104 31 119 66C125 80 140 80 140 103C140 126 110 132 78 132C45 132 14 126 17 97Z" fill="#fffaf1"/>
        <path d="M19 100C28 129 123 132 138 101C138 142 14 138 19 100" fill="#f6dfc9" stroke="none"/>
        <g>
        <g transform="translate(84 87) rotate(-5)">
        <ellipse cx="-33" cy="8" rx="10" ry="7" fill={blush} stroke="none"/>
        <ellipse cx="33" cy="8" rx="10" ry="7" fill={blush} stroke="none"/>
        {eye(-21,0,stage)}
        {eye(21,0,stage)}
        <g transform="translate(0 4)">
        {smile(0,0,stage)}<path d="M-8 0Q-5 7 0 0Q4 7 8 0" fill="none" strokeWidth="3.2"/></g></g></g>
        </g>
        <g className={styles.seated}>
        <g transform="translate(46 108) rotate(27)">
        <path d="M-8 4C-13 -9 9 -12 9 -1Q9 7 0 7" fill="#fffaf1" strokeWidth="3.2"/></g>
        </g>
        <g className={styles.head}>
        <g transform="translate(55 62)">
        <ellipse cx="0" cy="0" rx="3.5" ry="2.8" fill="white" stroke="none"/>
        <ellipse cx="-6" cy="6" rx="1.7" ry="1.6" fill="white" stroke="none"/></g>
        </g>
    </>,
}

const items = {
    ...travelIcons,
    cherry: <>
        <path d="M-10 5Q-9-8 2-16Q11-9 10 2" fill="none" strokeWidth="3.6"/>
        <path d="M1-15Q8-22 19-16Q12-6 1-15Z" fill="#99d579"/>
        <circle cx="-9.5" cy="10" r="9.4" fill="#ff5165"/>
        <circle cx="10" cy="6" r="9.7" fill="#ff7a7e"/>
        <path d="M-14 8q0-2 3-3M6 4q0-2 3-3" fill="none" stroke="#ffe2d7" strokeWidth="2.8"/>
    </>,
    pudding: <>
        <ellipse cy="0" rx="24" ry="5.5" fill="#fff8f1"/>
        <path d="M-19-3L-14-20Q0-25 14-20L19-3Q0 5-19-3Z" fill="#ffdb69"/>
        <path d="M-15-16Q-19-25 0-25Q20-25 15-15Q9-11 7-14T0-11Q-4-6-7-13Q-9-16-15-16Z" fill="#df8642" strokeWidth="2.2"/>
        <path stroke="#fff5b7" d="M-11-6l1-4"/>
        <path d="M3-28q2-8 7-8" fill="none" strokeWidth="2.3"/>
        <circle cx="2" cy="-27" r="5.2" fill="#ff707d" strokeWidth="2.4"/>
    </>,
    crown: <>
        <path d="M-21 2L-25-22L-12-14L-2-29L11-14L24-25L20 2Z" fill="#ffce51"/>
        <path d="M-21 2L-22-5L20-8V2Z" fill="#ffa748" strokeWidth="2.2"/>
        <path d="M-16-14v6m-3-3h6m21-7v6m-3-3h6" stroke="#fff9da" strokeWidth="2.7"/>
        <path d="M0-5Q-12-13-6-16Q-3-18 0-14Q6-21 8-14Q9-11 0-5Z" fill="#ff869d" strokeWidth="2"/>
    </>,
    whiskers: <>
        <path d="M0-4Q8-14 15-5Q19-1 23-3C25 10 9 16 0 6C-11 18-25 9-23-3Q-17-1-13-6Q-6-12 0-4Z" fill="white"/>
        <path d="M-15 4q4 4 8 1M8 5q6 1 8-2" stroke="#aed7ed" strokeWidth="2.5" fill="none"/>
    </>,
    rice: <>
        <path d="M-21 4L-8-15Q0-24 8-15L21 4Q26 18 12 18H-12Q-25 18-21 4Z" fill="#fff9ef"/>
        <path d="M-8 18V6Q-8 3-5 3H5Q8 3 8 6V18Z" fill="#47735c"/>
        <path d="M-6-9l1 1M5-4v1M-11 2l-1 1" stroke="#dcaf7f" strokeWidth="2.2"/>
    </>,
    clover: <>
        <path d="M0-12Q4-4-3 2" strokeWidth="4" fill="none"/>
        <path d="M0-13C-10-10-20-19-12-22C-13-31 0-28 0-13Z" fill="#9ddd77"/>
        <path d="M0-13C-1-26 11-32 12-23C22-20 12-10 0-13Z" fill="#74cf81"/>
        <path d="M0-13C-12-17-22-8-13-4C-13 5 0 0 0-13Z" fill="#63c985"/>
        <path d="M0-13C12-17 22-8 13-4C13 5 0 0 0-13Z" fill="#a6df77"/>
        <circle cy="-13" r="3.3" fill="#fff499" strokeWidth="2"/>
    </>,
    tiara: <>
        <path d="M-19 1L-22-12Q-16-10-13-6Q-16-17-7-17L0-23L7-17Q16-17 13-6Q16-10 22-12L19 1Q0-3-19 1Z" fill="#ffe196"/>
        <path d="M0-5C-20-17-6-27 0-20C6-27 20-17 0-5Z" fill="#ff85b9" strokeWidth="2.7"/>
        <path d="M-5-16l1-1" stroke="#fff1fc" strokeWidth="3"/>
        <g fill="#fff6fe" strokeWidth="2.2"><circle cx="-20" cy="-12" r="3.4"/><circle cx="20" cy="-12" r="3.4"/><circle cy="-25" r="2.8"/></g>
        <path d="M-17-3Q0-6 17-3" fill="none" stroke="#e79262" strokeWidth="2.2"/>
    </>,
    sticker: <>
        <path d="M0-18 6-7 19-4 10 5 11 18 0 12 -11 18 -10 5 -19-4 -6-7Z" fill="#ffcf56" stroke="#fff9e2" strokeWidth="6"/>
        <path d="M0-18 6-7 19-4 10 5 11 18 0 12 -11 18 -10 5 -19-4 -6-7Z" fill="#ffcf56"/>
        <path d="M-4 0v1M4 0v1" strokeWidth="3.6"/>
    </>,
}

const shared = {strokeLinecap:'round', strokeLinejoin:'round', fill:'#fff1d8', stroke:'#53362c'} as const

export const OrnamentIcon = ({item}:{item:Ornament}) => item === 'none' ? null :
    <svg {...shared} viewBox={ornaments[item].anchor === 'travel' ? '-42 -42 84 84' : ornaments[item].anchor === 'top' ? '-27 -39 54 54' : '-27 -27 54 54'}
        strokeWidth="3" aria-hidden="true">{items[item]}</svg>

export const accessory = (species:Species, item:Ornament) => {
    if (item === 'none') return null
    const anchor = ornaments[item].anchor
    if (anchor === 'travel') return null
    const [x,y,angle] = animals[species][anchor]
    const size = anchor === 'pin' ? .86 : .91
    return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} strokeWidth="3">{items[item]}</g>
}

interface Props {
    species: Species
    count: number
    item?: Ornament
    pose?: Pose
    portrait?: 'open' | 'smile'
    motion?: boolean
    jump?: boolean
    walker?: boolean
    snackFrom?: SnackOrigin
}

export const stageRibbon = (stage:number) => stage>=3 && <>
                <path fill={stage >= 4 ? '#ffce57' : '#ff93a9'} d="M0 -2Q-15 -15 -15 -6L-15 5Q-15 12 0 3Q15 12 15 5L15 -6Q15 -15 0 -2Z"/>
                <path d="M-9 -1L-4 0M9 -1L4 0" strokeWidth="1.8"/>
                {stage >= 4 ? <path d="M0 6C-15 -2 -5 -10 0 -5C5 -10 15 -2 0 6Z" fill="#ff7490"/> : <circle r="4" fill="#ffdbb4"/>}
            </>

export const PetArt = ({species,count,item='none',pose='none',portrait,motion=true,jump=false,snackFrom,walker=false}: Props) => {
    const [x,y] = animals[species].chest
    const stage = stageFor(count)
    const size = portrait ? 1 : [.76,.84,.92,1][stage-1] ?? .76
    const blush = ['#ffb3a7','#ffada1','#ffa49a','#ff948e'][stage-1]
    const ribbon = !isCamera(item) && stageRibbon(stage)
    const bow = ribbon && <g transform={`translate(${x} ${y}) rotate(-3)`} strokeWidth="2.3">{ribbon}</g>
    const marks = <>
            {pose==='wave' && <path d="M132 66l9-11m-3 17 13-3" fill="none" strokeWidth="4"/>}
            {!snackFrom && pose==='special' && <g fill="#ff819e" strokeWidth="3">
                <path d="M138 54C112 39 131 28 138 39C149 27 162 41 138 54Z"/>
                <path d="M17 51C-1 41 11 32 17 40C23 31 35 42 17 51Z"/>
            </g>}
    </>
    return <svg {...shared} className={motion && !snackFrom ? styles.art+' '+styles.live : styles.art}
        data-portrait={portrait} data-eating={snackFrom ? true : undefined} data-stage={stage} data-walker={walker ? species : undefined} data-pose={pose} viewBox="0 0 160 160" aria-hidden="true" focusable="false" strokeWidth="3.5">
        <g className={jump ? styles.jump : undefined}>
            <g transform={`translate(80 145) scale(${size}) translate(-80 -145)`}>
            <g className={styles.figure}>
            {walker ? <Stride species={species} stage={stage} blush={blush} bow={bow} ribbon={ribbon} marks={marks} ornament={item}
                item={accessory(species,item)} top={item!=='none' && ornaments[item].anchor==='top'}/> : <>
                <TravelGear species={species} item={item} view="front" behind/>
                {faces[species](stage,blush)}
                {bow}
                {accessory(species,item)}
                <TravelGear species={species} item={item} view="front"/>
                {marks}
            </>}
            {snackFrom && <SnackBite species={species} from={snackFrom}/>}
            </g>
            </g>
        </g>
    </svg>
}
