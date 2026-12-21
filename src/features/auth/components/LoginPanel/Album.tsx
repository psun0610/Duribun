import styles from './LoginPanel.module.scss'

export const Album = () => (
    <svg aria-hidden viewBox="0 0 340 190" className={styles.album} fill="none">
        <g transform="rotate(-11 106 91)">
            <rect x="42" y="20" width="140" height="150" rx="18" fill="var(--surface)" />
            <clipPath id="sea"><rect x="50" y="28" width="124" height="114" rx="12"/></clipPath>
            <g clipPath="url(#sea)">
                <path fill="var(--primary-tint)" d="M50 28h124v114H50z"/>
                <circle cx="129" cy="71" r="22" fill="var(--secondary)"/>
                <path d="M50 78Q74 64 91 83T135 95H50Z" fill="var(--primary)"/>
                <path d="M50 94H174V142H50Z" fill="var(--primary-deep)"/>
                <path d="M113 99h32m-25 6h16m-7 7h10M66 124h20m-12 6h19M65 104h13" stroke="var(--secondary)" strokeWidth="3" strokeLinecap="round"/>
                <path d="M65 58q6-4 10 3 3-7 10-7" stroke="var(--foreground)" strokeWidth="2" strokeLinecap="round"/>
            </g>
            <circle cx="113" cy="155" r="4" fill="var(--primary)"/>
        </g>
        <g transform="rotate(9 224 100)">
            <rect x="151" y="16" width="140" height="152" rx="18" fill="var(--surface)"/>
            <rect x="159" y="24" width="124" height="114" rx="12" fill="var(--secondary-tint)"/>
            <path d="M174 48h94v53h-94z" fill="var(--secondary)"/>
            <path d="M174 71h94m-61-23v53m30-53v53" stroke="var(--secondary-tint)" strokeWidth="5"/>
            <rect x="159" y="96" width="124" height="42" rx="12" fill="var(--primary-tint)"/>
            <ellipse cx="221" cy="113" rx="41" ry="11" fill="var(--surface)"/>
            <path d="M243 80q25-6 14 10-5 7-17 5" stroke="var(--primary-deep)" strokeWidth="6"/>
            <path d="M192 75q0 38 27 38t27-38" fill="var(--primary)"/>
            <ellipse cx="219" cy="75" rx="27" ry="8" fill="var(--primary-deep)"/>
            <ellipse cx="219" cy="75" rx="20" ry="5.5" fill="var(--foreground)"/>
            <path d="M211 61q-6-6 0-11m11 10q-6-6 0-11" stroke="var(--surface)" strokeWidth="3" strokeLinecap="round"/>
            {[0,1,2,3,4].map(i =>
                <path key={i} transform={'translate(' + (190 + i*15) + ' 153)'} fill="var(--secondary)" d="M0-6 2-2 6-2 3 1 4 5 0 3-4 5-3 1-6-2-2-2Z"/>
            )}
        </g>
    </svg>
)
