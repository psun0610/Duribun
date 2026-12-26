import type { Category } from '../types'

export const Art = ({category}: { category: Category | 'pending' }) => (
    <svg viewBox="0 0 100 100" data-art={category} aria-hidden fill="none">
        <rect width="100" height="100" fill="var(--paper)"/>
        {category === 'pending' ? <g fill="#245849">
            <rect width="100" height="100" fill="#eaf4ee"/>
            <path d="M50 80C44 72 27 56 27 40a23 23 0 0 1 46 0c0 16-17 32-23 40Z"/>
            <circle cx="50" cy="40" r="9" fill="white"/>
        </g> : category === 'cafe' ? <>
            <path fill="var(--light)" d="M0 0h56L0 90zm72 0h16L23 100H7z"/>
            <ellipse cx="51" cy="68" rx="31" ry="7" fill="white"/>
            <path d="M64 46q19-4 9 9-3 4-10 4" stroke="currentColor" strokeWidth="4"/>
            <path d="M29 43q0 24 19 24t19-24" fill="var(--tone)"/>
            <ellipse cx="48" cy="43" rx="19" ry="6" fill="white"/>
            <ellipse cx="48" cy="44" rx="16" ry="4" fill="currentColor"/>
            <path d="M44 34q-4-3 0-8m8 8q-4-3 0-8" stroke="var(--tone)" strokeWidth="2" strokeLinecap="round"/>
        </> : category === 'activity' ? <>
            <path d="M0 75Q24 50 47 72T100 68V100H0Z" fill="var(--light)"/>
            <circle cx="70" cy="26" r="11" fill="white"/>
            <g transform="rotate(-18 50 50)">
                <path d="M22 37q0-4 4-4h48q4 0 4 4v8a5 5 0 0 0 0 10v8q0 4-4 4H26q-4 0-4-4v-8a5 5 0 0 0 0-10Z" fill="var(--tone)"/>
                <path d="M62 33v34" stroke="white" strokeWidth="2" strokeDasharray="3 3"/>
                <path d="m42 39 3.4 7.3 8 1-5.9 5.5 1.5 8-7-3.9-7 3.9 1.5-8-5.9-5.5 8-1Z" fill="white"/>
            </g>
        </> : <>
            <path d="M0 14h100M0 23h100M0 78h100M0 87h100" stroke="var(--light)" strokeWidth="4"/>
            <circle cx="50" cy="50" r="23" fill="white"/>
            <circle cx="50" cy="50" r="17" fill="var(--light)"/>
            <path d="M39 43q8-9 16-3t4 14-17 6q-9-3-3-17" fill="white"/>
            <circle cx="50" cy="50" r="7" fill="var(--tone)"/>
            <path d="M20 32v36m-4-36v11q4 6 8 0V32m56 13v23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/>
            <ellipse cx="80" cy="40" rx="5" ry="9" fill="currentColor"/>
        </>}
    </svg>
)
