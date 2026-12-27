import type { TravelGearProps } from './types/travelGear.types'

const fitting = {
    cat:     {front:[85,63,-3], near:[101,64], side:[101,65]},
    dog:     {front:[86,71,-3], near:[101,69], side:[101,70]},
    bear:    {front:[82,71,-3], near:[101,70], side:[101,71]},
    hamster: {front:[84,65,-4], near:[101,66], side:[101,66]},
    mochi:   {front:[84,87,-5], near:[106,87], side:[108,86]},
} as const

// The high outer corners taper back to the temples. Keep the lower rim above the blush.
const lens = <>
    <path d="M-19-9Q-20-12-16-11C-5-10 11-11 15-5Q18 0 11 6C6 10-4 11-10 6Q-16 0-19-9Z" fill="#070707" strokeWidth="1.8"/>
    <path d="M-14-7Q4-8 12-4Q15 0 8 5Q-7 12-14-7Z" stroke="none" fill="#1a1a1b"/>
    <path d="M-10-6Q-4-7 4-6L-5 5Q-8 4-11 0L-6-6Z" fill="#333335" stroke="none"/>
    <path d="M-6-4L-9-1" stroke="#dddddf" strokeWidth="1.9" fill="none"/>
    <path d="M-15-10L-14-8L-12-7L-14-6L-15-4L-16-6L-18-7L-16-8Z" fill="#fff" stroke="none"/>
</>

export const shades = <g stroke="#080808">
    <path d="M-8-2Q0-7 8-2" strokeWidth="4.2" fill="none"/>
    <g transform="translate(-20 0)">{lens}</g>
    <g transform="translate(20 0) scale(-1 1)">{lens}</g>
</g>

export function Sunglasses({species,view}: Pick<TravelGearProps,'species'|'view'>) {
    const fit=fitting[species]
    if (view==='back') return null
    if (view==='side') {
        const [x,y]=fit.side
        return <g stroke="#080808" transform={`translate(${x} ${y})`}>
            <path d="M-38-7Q-35-10-28-9L-10-6M10-3L16-3" fill="none" strokeWidth="3.6"/>
            <g transform="scale(.79 1)">{lens}</g>
        </g>
    }
    if (view==='near') {
        const [x,y]=fit.near
        return <g stroke="#080808" transform={`translate(${x} ${y}) rotate(-3)`}>
            <path d="M-47-9L-32-6M-5-2Q1-7 10-2" strokeWidth="4" fill="none"/>
            <g transform="translate(-17 0) scale(.96 1)">{lens}</g>
            <g transform="translate(16 0) scale(-.64 .94)">{lens}</g>
        </g>
    }
    const [x,y,angle]=fit.front
    return <g transform={`translate(${x} ${y}) rotate(${angle})`}>{shades}</g>
}
