import { BrandMark } from '@/components/BrandMark'
import { Button, Input } from '@/components/ui'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import { PROFILE_COPY } from '@/features/profile/components/ProfileSetupForm/const/profileSetupForm.const'
import { TITLE } from '@/features/couple/components/CoupleOnboarding/const/coupleOnboarding.const'
import { StartScene } from './LoginPanel/StartScene'
import { LOGIN_PANEL_COPY as copy } from './LoginPanel/const/loginPanel.const'
import login from './LoginPanel/LoginPanel.module.scss'
import setup from './Setup.module.scss'
import s from './EntrySkeleton.module.scss'

export function EntrySkeleton({screen}: {screen:'login'|'profile'|'connect'}) {
    if (screen==='login') return <main className={login.login} data-screen={screen} aria-busy="true">
        <header className={login.navBar}><BrandMark/>{copy.brand}</header>
        <div className={login.stage}>
            <div className={login.art}><StartScene/></div>
            <section className={login.content}>
                <h1 className={login.title}>{copy.title}</h1>
                <div className={login.providerList}>
                    <Skeleton variant="results" label="로그인 방법 불러오는 중"/>
                    <Button variant="ghost" disabled>{copy.email}</Button>
                </div>
            </section>
        </div>
    </main>
    const profile=screen==='profile'
    return <main className={setup.page} data-screen={screen} aria-busy="true">
        <header className={setup.header}><span className={setup.logo}><BrandMark/>두리번</span></header>
        <div className={setup.stage}>
            <div className={setup.scene}><StartScene pose={profile?'hello':'letter'}/></div>
            <section className={setup.body}>
                <h1>{profile?PROFILE_COPY.title:TITLE.select}</h1>
                {profile ? <div className={s.fields}>
                    <Skeleton variant="pickPhotos" label="프로필 사진 불러오는 중"/>
                    <label>{PROFILE_COPY.nameLabel}<Input disabled placeholder={PROFILE_COPY.namePlaceholder}/></label>
                    <label>{PROFILE_COPY.emailLabel}<Input disabled placeholder={PROFILE_COPY.emailPlaceholder}/></label>
                    <label>생년월일<Input disabled type="date"/></label>
                </div> : <Skeleton variant="results" label="커플 연결 상태 확인 중"/>}
            </section>
        </div>
    </main>
}
