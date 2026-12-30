import { notFound } from 'next/navigation'
import { Preview } from './Preview'

const Page = async ({searchParams}:{searchParams:Promise<{page?:string;screen?:string;first?:string;wardrobe?:string;room?:string}>}) => {
    if (process.env.NODE_ENV !== 'development') notFound()
    const { screen,first,wardrobe,room,page } = await searchParams
    return <Preview journalPath={page} room={room==='1'} wardrobe={wardrobe==='1'} key={screen+':'+first} screen={screen ?? 'home'} first={first==='1'}/>
}

export default Page
