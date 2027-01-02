import { Policy } from './Policy'
import s from './privacy.module.scss'

export const metadata = {
    title: '두리번 개인정보 처리방침',
    description: '두리번에서 사용하고 공유하는 개인정보, 보관 기간과 계정 삭제 방법을 확인하세요.',
}

export default function Privacy(){
    return <main className={s.page}><Policy/></main>
}
