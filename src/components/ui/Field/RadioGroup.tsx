import { Input } from './Input'
import { useId } from 'react'
import styles from './RadioGroup.module.scss'

export function RadioGroup({label,options,value,onChange}:{
    label:string
    options:readonly string[]
    value:number|null
    onChange?:(value:number)=>void
}){
    const name=useId()
    return <div role="radiogroup" aria-label={label} className={styles.group}>
        {options.map((text,i)=><label key={text}>
            <Input unstyled type="radio" name={name} checked={value===i} disabled={!onChange} onChange={()=>onChange?.(i)}/>
            {text}
        </label>)}
    </div>
}
