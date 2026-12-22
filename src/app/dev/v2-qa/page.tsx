import { notFound } from 'next/navigation'
import { Preview } from './Preview'

const Page = async ({searchParams}:{searchParams:Promise<{screen?:string}>}) => {
    if (process.env.NODE_ENV !== 'development') notFound()
    const { screen } = await searchParams
    return <Preview key={screen} screen={screen ?? 'home'}/>
}

export default Page
