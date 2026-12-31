import { BottomCTA } from '@/components/ui/BottomCTA'
import { Button, MenuItem } from '@/components/ui'
import { Input } from '@/components/ui/Field'
import { Check, Palette } from 'lucide-react'
import { useTheme } from '@/components/ThemeProvider'
import { THEMES, themeNames } from '@/lib/themes'
import { BottomSheet } from '@/components/ui/BottomSheet'
import styles from './ThemePanel.module.scss'
import journal from './Journal.module.scss'

export const ThemeMenu=({open}:{open:()=>void})=>{
    const {theme}=useTheme()
    return <MenuItem icon={<Palette aria-hidden/>} label="테마" aria-label="테마" aria-describedby="current-theme" onClick={open}>
        <span className={styles.dot} aria-hidden="true"/>
        <span id="current-theme" className={journal.sr}>{THEMES[theme].name}</span>
    </MenuItem>
}

export const ThemePanel=({close}:{close:()=>void})=>{
    const {theme,setTheme,unsaved}=useTheme()
    return <BottomSheet title="강조 색상" close={close}>
        <fieldset className={styles.options}>
            <legend className={journal.sr}>강조 색상</legend>
            {themeNames.map(key=>{
                const {name,accent}=THEMES[key]
                return <label key={key} data-active={theme===key}>
                    <Input type="radio" name="accent" value={key} checked={theme===key}
                        onChange={()=>setTheme(key)}/>
                    <span className={styles.dot} style={{backgroundColor:accent}}/>
                    {name}
                    {theme===key && <span className={styles.active} aria-hidden="true">
                        <Check size={16} strokeWidth={2.6}/>선택됨
                    </span>}
                </label>
            })}
        </fieldset>
        {unsaved && <p role="status">이 브라우저에서는 새로고침하면 선택한 색이 초기화돼요.</p>}
        <BottomCTA.Single><Button variant="primary" type="button" onClick={close}>완료</Button></BottomCTA.Single>
    </BottomSheet>
}
