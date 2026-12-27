'use client'

import { useState } from 'react'
import { Journal } from '@/features/v2/ui/Journal'
import { fixtures } from './fixtures'

export const Preview = ({screen,first,wardrobe}:{screen:string;first:boolean;wardrobe:boolean}) => {
    const [api] = useState(() => fixtures(screen,first))
    const tab = screen === 'map' ? 'map' : screen === 'me' ? 'me' : screen === 'wish' ? 'wish' : 'home'
    const write = ['write','undated','restaurant'].includes(screen)
    const id = screen==='restaurant' ? '3' : write || ['detail','compare','waiting','photo'].includes(screen) ? '0' : undefined
    const room=typeof location!=='undefined' && new URLSearchParams(location.search).get('room')==='1'
    return <Journal api={api} initialRoute={{room,wardrobe,tab,id,write,add:screen === 'add'}}/>
}
