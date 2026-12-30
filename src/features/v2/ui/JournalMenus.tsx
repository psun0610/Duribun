import { CalendarCheck, Heart, HeartHandshake, Share2, SlidersHorizontal, UserRound } from 'lucide-react'
import { MenuItem, MenuList } from '@/components/ui'
import { copy } from './const/journal.const'
import type { AddPlaceMenuProps, AccountLinksProps } from './types/journalMenus.types'

export function AddPlaceMenu({choose}:AddPlaceMenuProps) {
    return <MenuList>
        <MenuItem icon={<CalendarCheck aria-hidden/>} label={copy.visited} disabled={!choose} onClick={()=>choose?.('visited')}/>
        <MenuItem icon={<Heart aria-hidden/>} label={copy.candidate} disabled={!choose} onClick={()=>choose?.('candidate')}/>
    </MenuList>
}

export function CoupleLinks({open}:AccountLinksProps) {
    return <>
        <MenuItem icon={<UserRound aria-hidden/>} label="커플 정보 보기" disabled={!open} onClick={()=>open?.('couple')}/>
        <MenuItem icon={<Share2 aria-hidden/>} label="우리가 공유한 후기" disabled={!open} onClick={()=>open?.('sharedPosts')}/>
    </>
}

export function SettingsLinks({open}:AccountLinksProps) {
    return <>
        <h2>앱 설정</h2>
        <MenuItem icon={<HeartHandshake aria-hidden/>} label="추천 공유 설정" disabled={!open} onClick={()=>open?.('sharing')}/>
        <MenuItem icon={<SlidersHorizontal aria-hidden/>} label="홈 지도 설정" disabled={!open} onClick={()=>open?.('settings')}/>
    </>
}
