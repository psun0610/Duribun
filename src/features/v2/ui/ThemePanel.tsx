import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Check, ChevronRight, Palette } from 'lucide-react'
import { useTheme } from '@/components/ThemeProvider'
import { THEMES, themeNames } from '@/lib/themes'
import { BottomSheet } from '@/components/ui/BottomSheet'
import styles from './ThemePanel.module.scss'
import journal from './Journal.module.scss'

export const ThemeMenu=({open}:{open:()=>void})=>{
    const {theme}=useTheme()
    return <Button variant="neutral" type="button" aria-label="테마" aria-describedby="current-theme" onClick={open}>
        <Palette size={17}/><span>테마</span>
        <strong id="current-theme" className={styles.current}>
            <span className={styles.dot}/>{THEMES[theme].name}
        </strong>
        <ChevronRight size={17}/>
    </Button>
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
        <Button variant="neutral" type="button" className={journal.primary} onClick={close}>완료</Button>
    </BottomSheet>
}
