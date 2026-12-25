import { notFound } from 'next/navigation'
import { OnboardingPreview } from '@/features/couple/components/CoupleOnboarding/Preview'
import { ProfileSetupForm } from '@/features/profile/components/ProfileSetupForm'

const Page = async ({searchParams}:{searchParams:Promise<{screen?:string}>}) => {
    if (process.env.NODE_ENV !== 'development') notFound()
    const { screen = 'onboarding' } = await searchParams
    if (screen === 'profile') return <ProfileSetupForm owner="mock" initialValues={{
        displayName:'윤서', email:'tester@example.test', avatarUrl:'', isEmailDisabled:true,
    }}/>
    return <OnboardingPreview key={screen} screen={screen}/>
}

export default Page
