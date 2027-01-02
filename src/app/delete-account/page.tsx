import Link from 'next/link'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { Contact } from '../privacy/contact'
import s from '../privacy/privacy.module.scss'
import { RequestForm } from './RequestForm'

export const metadata={title:'두리번 회원 탈퇴 및 데이터 삭제'}
export const dynamic='force-dynamic'
export default async function DeleteAccount(){
    const client=await createServerSupabaseClient()
    const {data:{user}}=await client.auth.getUser()
    const state=user ? await client.rpc('deletion_status',{}) : null
    return <main className={s.page}>
        <h1>두리번 회원 탈퇴</h1>
        <section><h2>내 계정과 기록을 삭제해요</h2>
            <p>로그인 정보와 프로필, 내가 올린 사진, 후기, 일기, 알림과 기기 연결을 삭제해요. 커플 연결이 끊기고 공유하던 기록에 접근할 수 없게 돼요. 상대방의 계정과 직접 작성한 기록은 삭제 대상에서 제외돼요.</p>
            <p>본인 확인 후 7일 이내 삭제를 목표로 하며 이메일로 결과를 알려 드려요. 삭제가 끝나면 복구할 수 없어요. 필요한 사진과 기록은 먼저 저장해 주세요.</p>
        </section>
        {!user ? <section><h2>앱 없이도 요청할 수 있어요</h2>
            <p>탈퇴하려는 계정으로 로그인해 주세요. 로그인할 수 없다면 아래 연락처로 계정 삭제를 요청해 주세요. 비밀번호나 인증 코드는 보내지 마세요.</p>
            <Link href="/login?next=%2Fdelete-account">로그인하고 탈퇴 요청하기</Link>
        </section> : state?.error ? <p role="alert">접수 내역을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.</p>
            : <RequestForm account={user.email?.replace(/^(.{1,3})[^@]*@/, '$1***@') ?? '현재 로그인한 계정'} key={user.id} subject={user.id} request={state?.data?.[0]}/>}
        <Link href="/">두리번으로 돌아가기</Link>
        <Contact deletion/>
        <Link href="/privacy">개인정보 처리방침</Link>
    </main>
}
