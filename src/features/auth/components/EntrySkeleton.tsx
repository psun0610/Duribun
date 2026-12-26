import s from './EntrySkeleton.module.scss'

export const EntrySkeleton = ({screen}: {screen:'login'|'profile'|'connect'}) => (
    <main aria-busy="true" aria-label="화면 준비 중" className={s.frame} data-screen={screen}>
        <div aria-hidden="true" className={s.start}>
            <span className={s.title}/>
            <span className={s.intro}/>
            {screen !== 'connect' && <span className={s.picture}/>}
            <span/><span/>{screen === 'login' && <span/>}
        </div>
    </main>
)
