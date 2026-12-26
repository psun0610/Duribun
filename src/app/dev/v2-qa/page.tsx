import { notFound } from 'next/navigation'
import { Preview } from './Preview'

const Page = async ({searchParams}:{searchParams:Promise<{screen?:string;first?:string;wardrobe?:string}>}) => {
    if (process.env.NODE_ENV !== 'development') notFound()
    const { screen,first,wardrobe } = await searchParams
    return <Preview wardrobe={wardrobe==='1'} key={screen+':'+first} screen={screen ?? 'home'} first={first==='1'}/>
}

export default Page
