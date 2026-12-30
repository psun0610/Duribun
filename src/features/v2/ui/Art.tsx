import type { Category } from '../types'

const background = {
    restaurant:'#fff0b5',
    cafe:'#ffd6cc',
    activity:'#cee7f7',
    pending:'#eaf4ee',
}

// The plate has uneven whitespace in the artwork. Center its visible bounds.
export const Art = ({category}: { category: Category | 'pending' }) => (
    <svg viewBox="0 0 100 100" data-art={category} aria-hidden="true" fill="none"
        style={{backgroundColor:background[category]}}>
        {category === 'pending' ? <g fill="#245849">
            <path d="M50 80C44 72 27 56 27 40a23 23 0 0 1 46 0c0 16-17 32-23 40Z"/>
            <circle cx="50" cy="40" r="9" fill="white"/>
        </g> : <image x={category==='restaurant'?9.5:8.5} y={category==='restaurant'?6.9:8.5} width="83" height="83"
            href={category==='activity'?'/place-art/activity.svg':'/place-art/'+category+'.webp'}/>}
    </svg>
)
