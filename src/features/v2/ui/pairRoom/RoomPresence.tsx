import { useEffect, useRef, useState, type RefObject } from 'react'
import styles from './RoomPresence.module.scss'

// A scene change remounts the header. The room owns the greeting for this visit.
export function RoomPresence({name,linked,outside,greeted}:{
    name:string
    linked:boolean
    outside:boolean
    greeted?:RefObject<boolean>
}) {
    const localGreeting = useRef(false)
    if (!linked) return null
    const nickname = name.trim() || '상대'
    const honorific = nickname.endsWith('님') ? '' : '님'
    return <>
        <span className={'connect '+styles.pill} data-connected="true">
            <bdi>{nickname}</bdi>{honorific}과 함께
        </span>
        {!outside && <Greeting name={nickname} honorific={honorific} greeted={greeted ?? localGreeting}/>}
    </>
}

const Greeting = ({name,honorific,greeted}:{name:string;honorific:string;greeted:RefObject<boolean>}) => {
    const [visible,setVisible] = useState(false)
    useEffect(()=>{
        if (greeted.current) return
        const show = setTimeout(()=>{
            greeted.current = true
            setVisible(true)
        },150)
        const hide = setTimeout(()=>setVisible(false),3000)
        return ()=>{
            clearTimeout(show)
            clearTimeout(hide)
        }
    },[greeted])
    return <span role="status" aria-atomic="true" className={styles.greeting}>
        {visible && <span><bdi>{name}</bdi>{honorific}이 놀러 왔어요</span>}
    </span>
}
