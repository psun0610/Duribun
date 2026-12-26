import { notFound } from 'next/navigation'
import { Preview } from './Preview'

const Page = async ({searchParams}:{searchParams:Promise<{screen?:string;first?:string}>}) => {
    if (process.env.NODE_ENV !== 'development') notFound()
    const { screen,first } = await searchParams
    return <Preview key={screen+':'+first} screen={screen ?? 'home'} first={first==='1'}/>
}

export default Page
