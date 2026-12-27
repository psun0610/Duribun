import { shades, Sunglasses } from './Sunglasses'
import type { TravelGearProps } from './types/travelGear.types'
import type { Ornament } from './const/pet.const'

const panels = {
    backpack: <>
        <path d="M-10-21V-26Q-10-34 0-34Q10-34 10-26V-21" stroke="#53362c" fill="none" strokeWidth="9"/>
        <path d="M-10-21V-26Q-10-34 0-34Q10-34 10-26V-21" stroke="#a7693e" fill="none" strokeWidth="3"/>
        <rect x="-31" y="4" width="62" height="23" rx="8" fill="#de8734" stroke="#53362c" strokeWidth="3.5"/>
        <path d="M-26-3Q-26-26-4-26H5Q26-26 26-4L27 17Q28 32 14 32H-14Q-28 32-27 17Z" stroke="#53362c" fill="#ffbe3e" strokeWidth="4"/>
        <path d="M-25 10Q-21 28-5 28H10Q23 27 25 11Q28 30 14 30H-14Q-27 30-25 10" stroke="none" fill="#ed922c" strokeWidth="0"/>
        <path d="M-18-9Q-17-18-8-19" stroke="#ffe7a5" fill="none" strokeWidth="3.6"/>
        <rect x="-20" y="3" width="40" height="23" rx="8" fill="#fff0b6" stroke="#53362c" strokeWidth="3.6"/>
        <path d="M-18 11H17" stroke="#53362c" fill="none" strokeWidth="2.6"/>
        <path d="M10 12V17" stroke="#53362c" fill="none" strokeWidth="3.4"/>
        <g transform="translate(-1 -8) rotate(0) scale(0.96)">
        <path d="M-4-6Q-3-14 4-10L6-6Q15-6 10 1L7 3Q12 12 2 10L0 8Q-8 14-9 6L-7 2Q-16-2-9-7Z" stroke="#53362c" fill="#fff9e9" strokeWidth="2.5"/>
        <circle cx="0" cy="0" r="3.5" fill="#ffbe3e" stroke="#53362c" strokeWidth="0"/>
        </g>
    </>,
    camera: <>
        <rect x="-24" y="-27" width="14" height="10" rx="4" fill="#f78579" stroke="#53362c" strokeWidth="3.4"/>
        <path d="M-8-18L-4-25Q-3-28 2-28H11Q15-28 18-19" stroke="#53362c" fill="#ffbe3e" strokeWidth="3.8"/>
        <rect x="-33" y="-20" width="66" height="46" rx="12" fill="#fff9e9" stroke="#53362c" strokeWidth="4"/>
        <path d="M-31-3H31V14Q31 24 20 24H-20Q-31 24-31 14Z" stroke="none" fill="#ffbe3e" strokeWidth="0"/>
        <path d="M-31-4H31" stroke="#53362c" fill="none" strokeWidth="3"/>
        <circle cx="-23" cy="-12" r="3.5" fill="#f78579" stroke="#53362c" strokeWidth="2.4"/>
        <path d="M19-12H24" stroke="#53362c" fill="none" strokeWidth="3.2"/>
        <g transform="translate(2 4) rotate(0) scale(0.9099999999999999)">
        <circle cx="0" cy="0" r="20" fill="#fff1cf" stroke="#53362c" strokeWidth="3.8"/>
        <circle cx="0" cy="0" r="14" fill="#3d4159" stroke="#53362c" strokeWidth="3.2"/>
        <path d="M-11 3Q-3 10 12-3Q13 8 5 11Q-7 15-11 3Z" stroke="none" fill="#668aaf" strokeWidth="0"/>
        <circle cx="-4" cy="-5" r="4.3" fill="#fff" stroke="#53362c" strokeWidth="0"/>
        <circle cx="5" cy="5" r="2.1" fill="#ffeacc" stroke="#53362c" strokeWidth="0"/>
        </g>
    </>,
    trailPack: <>
        <path d="M-10-21V-26Q-10-34 0-34Q10-34 10-26V-21" stroke="#53362c" fill="none" strokeWidth="9"/>
        <path d="M-10-21V-26Q-10-34 0-34Q10-34 10-26V-21" stroke="#ac5e3f" fill="none" strokeWidth="3"/>
        <rect x="-33" y="4" width="66" height="24" rx="7" fill="#699179" stroke="#53362c" strokeWidth="3.6"/>
        <path d="M-26-15Q0-25 26-15L28 21Q28 33 16 33H-16Q-28 33-28 21Z" stroke="#53362c" fill="#97bb91" strokeWidth="4"/>
        <rect x="-18" y="9" width="36" height="18" rx="5" fill="#b3d3a6" stroke="#53362c" strokeWidth="3"/>
        <path d="M-16 15H16" stroke="#53362c" fill="none" strokeWidth="2.8"/>
        <path d="M-29-16Q-29-27-17-27H17Q29-27 29-16L28-6Q27 4 15 4H-15Q-28 4-29-6Z" stroke="#53362c" fill="#edb46d" strokeWidth="4"/>
        <path d="M-26-9Q-22 0-9-1H15Q24-1 26-9Q26 2 15 2H-15Q-26 2-26-9" stroke="none" fill="#d88842" strokeWidth="0"/>
        <rect x="-19.5" y="-26" width="9" height="39" rx="4" fill="#ac5e3f" stroke="#53362c" strokeWidth="3.1"/>
        <rect x="-21" y="-6" width="12" height="10" rx="3" fill="#ffdc82" stroke="#53362c" strokeWidth="2.8"/>
        <path d="M-15 -5v3" stroke="#53362c" fill="none" strokeWidth="2.5"/>
        <rect x="10.5" y="-26" width="9" height="39" rx="4" fill="#ac5e3f" stroke="#53362c" strokeWidth="3.1"/>
        <rect x="9" y="-6" width="12" height="10" rx="3" fill="#ffdc82" stroke="#53362c" strokeWidth="2.8"/>
        <path d="M15 -5v3" stroke="#53362c" fill="none" strokeWidth="2.5"/>
        <g transform="translate(0 -12) rotate(0) scale(0.62)">
        <path d="M0-10L3-4 10-3 5 2 6 9 0 6 -7 9 -6 2 -10-3 -3-4Z" stroke="#53362c" fill="#ffcf52" strokeWidth="2.8"/>
        </g>
    </>,
    filmCamera: <>
        <rect x="-25" y="-25" width="14" height="10" rx="2" fill="#ac5e3f" stroke="#53362c" strokeWidth="3.4"/>
        <rect x="13" y="-25" width="12" height="10" rx="2" fill="#ffe7b4" stroke="#53362c" strokeWidth="3.4"/>
        <rect x="-35" y="-20" width="70" height="46" rx="8" fill="#ffefce" stroke="#53362c" strokeWidth="4"/>
        <path d="M-33-5H33V15H-33Z" stroke="none" fill="#b86747" strokeWidth="0"/>
        <path d="M-33-5H33M-33 17H33" stroke="#53362c" fill="none" strokeWidth="3.2"/>
        <rect x="-29" y="-15" width="12" height="6" rx="2" fill="#50677b" stroke="#53362c" strokeWidth="2.7"/>
        <circle cx="25" cy="-12" r="2.9" fill="#fa7367" stroke="#53362c" strokeWidth="0"/>
        <rect x="-34" y="-4" width="11" height="21" rx="4" fill="#894734" stroke="#53362c" strokeWidth="3"/>
        <g transform="translate(4 4) rotate(0) scale(0.9800000000000001)">
        <circle cx="0" cy="0" r="20" fill="#ffe8bd" stroke="#53362c" strokeWidth="3.8"/>
        <circle cx="0" cy="0" r="14" fill="#3d4159" stroke="#53362c" strokeWidth="3.2"/>
        <path d="M-11 3Q-3 10 12-3Q13 8 5 11Q-7 15-11 3Z" stroke="none" fill="#668aaf" strokeWidth="0"/>
        <circle cx="-4" cy="-5" r="4.3" fill="#fff" stroke="#53362c" strokeWidth="0"/>
        <circle cx="5" cy="5" r="2.1" fill="#ffeacc" stroke="#53362c" strokeWidth="0"/>
        </g>
    </>,
    starPack: <>
        <path d="M-10-21V-26Q-10-34 0-34Q10-34 10-26V-21" stroke="#53362c" fill="none" strokeWidth="9"/>
        <path d="M-10-21V-26Q-10-34 0-34Q10-34 10-26V-21" stroke="#ff98a2" fill="none" strokeWidth="3"/>
        <rect x="-32" y="6" width="64" height="21" rx="8" fill="#ec7b87" stroke="#53362c" strokeWidth="3.4"/>
        <path d="M-28 1Q-28-27 0-27Q28-27 28 1V18Q28 33 13 33H-13Q-28 33-28 18Z" stroke="#53362c" fill="#91c5f4" strokeWidth="4"/>
        <path d="M-26 10Q-25 27-14 27H15Q26 26 26 10V18Q26 31 13 31H-14Q-26 31-26 18" stroke="none" fill="#658ec4" strokeWidth="0"/>
        <path d="M-18-7Q-17-15-7-18" stroke="#d6f2ff" fill="none" strokeWidth="3.8"/>
        <rect x="-21" y="4" width="42" height="23" rx="10" fill="#ffb0b6" stroke="#53362c" strokeWidth="3.4"/>
        <path d="M-18 12H7" stroke="#53362c" fill="none" strokeWidth="2.6"/>
        <g transform="translate(10 13) rotate(-9) scale(0.85)">
        <path d="M0-10L3-4 10-3 5 2 6 9 0 6 -7 9 -6 2 -10-3 -3-4Z" stroke="#53362c" fill="#ffcf52" strokeWidth="2.8"/>
        </g>
        <g transform="translate(0 -8) rotate(0) scale(0.74)">
        <path d="M0 9C-22-4-6-14 0-6C6-14 22-4 0 9Z" stroke="#53362c" fill="#f78579" strokeWidth="2.6"/>
        </g>
    </>,
    peachCamera: <>
        <path d="M-24 29Q-33 25-31 13L-29-11Q-29-29-13-29H12Q30-29 30-12L32 16Q33 31 17 31H-11Z" stroke="#53362c" fill="#ffb6bd" strokeWidth="4"/>
        <path d="M-29 12Q-23 29 0 25H15Q30 24 29 8Q34 32 15 29H-11Q-31 29-29 12Z" stroke="none" fill="#ec8794" strokeWidth="0"/>
        <rect x="5" y="-23" width="16" height="9" rx="3" fill="#fff9e9" stroke="#53362c" strokeWidth="3.2"/>
        <circle cx="-11" cy="-19" r="3" fill="#53362c" stroke="#53362c" strokeWidth="0"/>
        <circle cx="-19" cy="-5" r="6" fill="#ffbe3e" stroke="#53362c" strokeWidth="3.2"/>
        <g transform="translate(5 7) rotate(0) scale(0.9)">
        <circle cx="0" cy="0" r="20" fill="#fff9e9" stroke="#53362c" strokeWidth="3.8"/>
        <circle cx="0" cy="0" r="14" fill="#3d4159" stroke="#53362c" strokeWidth="3.2"/>
        <path d="M-11 3Q-3 10 12-3Q13 8 5 11Q-7 15-11 3Z" stroke="none" fill="#668aaf" strokeWidth="0"/>
        <circle cx="-4" cy="-5" r="4.3" fill="#fff" stroke="#53362c" strokeWidth="0"/>
        <circle cx="5" cy="5" r="2.1" fill="#ffeacc" stroke="#53362c" strokeWidth="0"/>
        </g>
        <g transform="translate(-19 15) rotate(-13) scale(0.59)">
        <path d="M0 9C-22-4-6-14 0-6C6-14 22-4 0 9Z" stroke="#53362c" fill="#f78579" strokeWidth="2.6"/>
        </g>
    </>,
}

const profiles = {
    backpack: <>
        <path d="M-14-18Q-14-28-3-28H6Q16-28 16-15V23Q16 30 6 30H-4Q-15 30-15 20Z" stroke="#53362c" fill="#ffbe3e" strokeWidth="4.4"/>
        <rect x="-17" y="4" width="24" height="21" rx="6" fill="#fff0b6" stroke="#53362c" strokeWidth="3.8"/>
        <path d="M-8-17V-7" stroke="#fff9e9" fill="none" strokeWidth="3.6"/>
        <g transform="translate(-5 14) rotate(0) scale(0.67)">
        <path d="M-4-6Q-3-14 4-10L6-6Q15-6 10 1L7 3Q12 12 2 10L0 8Q-8 14-9 6L-7 2Q-16-2-9-7Z" stroke="#53362c" fill="#fff9e9" strokeWidth="2.5"/>
        <circle cx="0" cy="0" r="3.5" fill="#ffbe3e" stroke="#53362c" strokeWidth="0"/>
        </g>
    </>,
    camera: <>
        <rect x="-14" y="-21" width="23" height="42" rx="6" fill="#ffbe3e" stroke="#53362c" strokeWidth="4.7"/>
        <rect x="-14" y="-21" width="23" height="13" rx="4" fill="#fff9e9" stroke="#53362c" strokeWidth="4.2"/>
        <rect x="6" y="-10" width="13" height="25" rx="5" fill="#ffe8b3" stroke="#53362c" strokeWidth="4"/>
        <rect x="14" y="-6" width="8" height="17" rx="4" fill="#53728c" stroke="#53362c" strokeWidth="3.6"/>
    </>,
    trailPack: <>
        <path d="M-14-18Q-14-28-3-28H6Q16-28 16-15V23Q16 30 6 30H-4Q-15 30-15 20Z" stroke="#53362c" fill="#97bb91" strokeWidth="4.4"/>
        <rect x="-17" y="4" width="24" height="21" rx="6" fill="#fab365" stroke="#53362c" strokeWidth="3.8"/>
        <rect x="-17" y="-24" width="12" height="26" rx="4" fill="#e7a664" stroke="#53362c" strokeWidth="3.2"/>
        <g transform="translate(-5 14) rotate(0) scale(0.67)">
        <path d="M0-10L3-4 10-3 5 2 6 9 0 6 -7 9 -6 2 -10-3 -3-4Z" stroke="#53362c" fill="#ffcf52" strokeWidth="2.8"/>
        </g>
    </>,
    filmCamera: <>
        <rect x="-14" y="-21" width="23" height="42" rx="6" fill="#c77855" stroke="#53362c" strokeWidth="4.7"/>
        <rect x="-14" y="-21" width="23" height="13" rx="4" fill="#fff9e9" stroke="#53362c" strokeWidth="4.2"/>
        <rect x="6" y="-10" width="13" height="25" rx="5" fill="#ffe8b3" stroke="#53362c" strokeWidth="4"/>
        <rect x="14" y="-6" width="8" height="17" rx="4" fill="#53728c" stroke="#53362c" strokeWidth="3.6"/>
    </>,
    starPack: <>
        <path d="M-14-18Q-14-28-3-28H6Q16-28 16-15V23Q16 30 6 30H-4Q-15 30-15 20Z" stroke="#53362c" fill="#91c5f4" strokeWidth="4.4"/>
        <rect x="-17" y="4" width="24" height="21" rx="6" fill="#ffb4bc" stroke="#53362c" strokeWidth="3.8"/>
        <path d="M-8-17V-7" stroke="#fff9e9" fill="none" strokeWidth="3.6"/>
        <g transform="translate(-5 14) rotate(0) scale(0.67)">
        <path d="M0 9C-22-4-6-14 0-6C6-14 22-4 0 9Z" stroke="#53362c" fill="#f78579" strokeWidth="2.6"/>
        </g>
    </>,
    peachCamera: <>
        <rect x="-14" y="-21" width="23" height="42" rx="6" fill="#ffb8bc" stroke="#53362c" strokeWidth="4.7"/>
        <rect x="-14" y="-21" width="23" height="13" rx="4" fill="#ffb8bc" stroke="#53362c" strokeWidth="4.2"/>
        <rect x="6" y="-10" width="13" height="25" rx="5" fill="#ffe8b3" stroke="#53362c" strokeWidth="4"/>
        <rect x="14" y="-6" width="8" height="17" rx="4" fill="#53728c" stroke="#53362c" strokeWidth="3.6"/>
    </>,
}

export const isCamera = (item:Ornament) => item==='camera' || item==='filmCamera' || item==='peachCamera'
export const travelIcons = {...panels, sunglasses:shades}

export function TravelGear({item,view,species,walking=false,behind=false}:TravelGearProps) {
    if (item==='sunglasses') {
        if (behind || view==='back') return null
        return <g data-travel={item} transform={species==='mochi' && walking && view!=='front'?'translate(0 10)':undefined}>
            <Sunglasses species={species} view={view}/>
        </g>
    }
    if (!Object.hasOwn(panels,item)) return null
    const key=item as keyof typeof panels
    const camera=isCamera(item)
    const cake=species==='mochi', bear=species==='bear'
    const front=view==='front', side=view==='side'
    const accent=key==='backpack' ? '#ffbe3e' : key==='starPack' || key==='peachCamera' ? '#ec8b9a' : '#b6764f'
    const strap=(d:string,width=6) => <g fill="none">
        <path d={d} strokeWidth={width}/>
        <path d={d} stroke={accent} strokeWidth={width-3.8}/>
    </g>

    if (behind) {
        if (!front || camera) return null
        return <g transform={`translate(${cake?19:bear?24:26} ${cake?103:94}) rotate(-12) scale(.72)`}>{profiles[key]}</g>
    }
    if (view==='back') return <g data-travel={item}>
        {camera ? strap(cake?'M29 81Q80 101 131 81':'M45 86Q80 94 115 86',5.5) : <>
            {strap(cake?'M28 88Q42 113 69 106M132 88Q118 113 91 106':'M46 94Q47 108 72 106M114 94Q113 108 88 106',6.7)}
            <g transform={cake?'translate(80 101) scale(.72)':'translate(80 87) scale(.68)'}>{panels[key]}</g>
        </>}
    </g>

    const lift=walking && !front && cake ? 10 : 0
    if (camera) {
        const x=front ? (bear?79:cake?90:87) : side ? (cake?128:walking && species==='hamster'?100:114) : cake?110:99
        const y=front ? (cake?116:114) : cake?115:walking && side?117:112
        const cord=front ? (cake?'M55 108Q64 116 80 113M130 102Q116 110 101 110':
            bear?'M57 101L69 114M102 100L91 113':'M65 100L76 114M108 97L99 112'):
            side ? (cake?'M78 112Q95 119 124 113':walking?`M79 107L${x} 116`:'M83 100Q96 110 112 112'):
            cake?'M64 107Q85 115 98 113M135 100L120 110':'M67 99L88 111M116 96L110 113'
        const scale=side ? .46 : key==='peachCamera' ? .445 : .48
        return <g data-travel={item} transform={`translate(0 ${lift})`}>
            {strap(cord,5.2)}
            <g transform={`translate(${x} ${y}) rotate(${side?1:5}) scale(${scale})`}>{side?profiles[key]:panels[key]}</g>
        </g>
    }
    if (front) return <g data-travel={item}>
        {strap(cake?'M32 78Q21 96 35 109M124 76Q138 92 130 108':
            bear?'M38 93Q38 98 43 103M115 94Q108 103 111 112':'M47 96L52 106M112 96Q105 108 110 119',6.8)}
    </g>
    const x=side?(cake?25:32):cake?23:34
    return <g data-travel={item} transform={`translate(0 ${lift})`}>
        {strap(cake?'M26 88Q54 86 59 102':side?'M37 94Q57 109 68 102':'M32 94Q45 103 63 100',7)}
        <g transform={`translate(${x} ${cake?104:99}) rotate(-11) scale(.73)`}>{profiles[key]}</g>
    </g>
}
