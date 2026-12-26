export const THEME_KEY = 'duribun.theme'
export const THEMES = {
    pink: {name:'핑크',accent:'#ff6b9d',ink:'#96234f',tint:'#ffeef4',steps:['#ffdee7','#ffbdd1','#ff95b6','#ff6b9d']},
    green:{name:'초록',accent:'#178660',ink:'#11553f',tint:'#e5f5ee',steps:['#cfefe2','#8fd6bb','#4fb08e','#178660']},
    sky:  {name:'하늘',accent:'#157db3',ink:'#105579',tint:'#e6f5fc',steps:['#cfeaf9','#93d4f3','#57add9','#157db3']},
    black:{name:'검정',accent:'#25282c',ink:'#25282c',tint:'#edeef0',steps:['#dcdee2','#afb4bb','#6a717a','#25282c']},
} as const

export type Theme = keyof typeof THEMES
export const themeNames = Object.keys(THEMES) as Theme[]
export const validTheme = (key:unknown):Theme =>
    typeof key==='string' && Object.hasOwn(THEMES,key)?key as Theme:'pink'

// Rendered before the body. Only these static palettes can become CSS.
export const themeStyles = themeNames.map(key=>{
    const {accent,ink,tint}=THEMES[key]
    return `html[data-theme="${key}"]{--primary:${accent};--accent:${accent};--accent-ink:${ink};--primary-tint:${tint};`+
        `--choice:${tint};--choice-ink:${ink};--ring:${ink};--primary-deep:${key==='pink'?'#e8437e':ink};`+
        `--tab-bg:${key==='black'?accent:tint};--tab-fg:${key==='black'?'white':ink};--tab-fill:${key==='black'?'none':THEMES[key].steps[0]};}`
}).join('')
export const initializeTheme = `(function(){var t;try{t=localStorage.getItem('${THEME_KEY}')}catch{}document.documentElement.dataset.theme=${JSON.stringify(themeNames)}.includes(t)?t:'pink'})()`
