import { notFound } from 'next/navigation'
import { OnboardingPreview } from '@/features/couple/components/CoupleOnboarding/Preview'

const Page = async ({searchParams}:{searchParams:Promise<{screen?:string}>}) => {
    if (process.env.NODE_ENV !== 'development') notFound()
    const { screen = 'onboarding' } = await searchParams
    return <OnboardingPreview key={screen} screen={screen}/>
}

export default Page
