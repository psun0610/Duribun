'use client'

import { usePathname } from 'next/navigation'
import { JournalLoading } from '@/features/v2/ui/JournalLoading'

export default function AppLoading() {
    const path = usePathname()
    if (path.startsWith('/app/journal/')) return <JournalLoading route={{journalPath:path.slice('/app/journal/'.length)}}/>
    if (path === '/app/friends') return <JournalLoading route={{journalPath:'friends'}}/>
    if (path === '/app/explore') return <JournalLoading route={{tab:'discover'}}/>
    if (path === '/app/wardrobe') return <JournalLoading route={{wardrobe:true}}/>
    if (path === '/app/room') return <JournalLoading route={{room:true}}/>
    if (path === '/app/places/new') return <JournalLoading route={{add:true}}/>
    const review = path.match(/^\/app\/places\/([^/]+)\/review(\/new)?$/)
    if (review) return <JournalLoading route={{id:review[1],write:!!review[2]}}/>
    return <JournalLoading route={{tab:path==='/app/settings'?'me':path==='/app/wish'?'wish':'home'}}/>
}
