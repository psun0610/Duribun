'use client'

import { useState } from 'react'
import { Journal } from '@/features/v2/ui/Journal'
import { fixtures } from './fixtures'

export const Preview = ({screen,first,wardrobe,room,journalPath}:{journalPath?:string;screen:string;first:boolean;wardrobe:boolean;room:boolean}) => {
    const [api] = useState(() => fixtures(screen,first))
    const tab = screen === 'discover' ? 'discover' : screen === 'map' ? 'map' : screen === 'me' ? 'me' : screen === 'wish' ? 'wish' : 'home'
    const write = ['write','undated','restaurant'].includes(screen)
    const id = screen==='restaurant' ? '3' : write || ['detail','compare','waiting','photo'].includes(screen) ? '0' : undefined
    return <Journal api={api} initialRoute={{journalPath,room,wardrobe,tab,id,write,add:screen === 'add'}}/>
}
