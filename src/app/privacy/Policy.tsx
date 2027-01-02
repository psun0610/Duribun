import Link from 'next/link'
import { ArrowUp, ChevronRight, HeartHandshake, LockKeyhole, Trash2 } from 'lucide-react'
import { Contact } from './contact'
import s from './privacy.module.scss'

const topics = [
    ['collection','어떤 정보를 왜 사용하나요?'],
    ['sharing','누가 내 기록을 볼 수 있나요?'],
    ['providers','어떤 외부 서비스를 이용하나요?'],
    ['device','기기 권한과 쿠키는 어떻게 관리하나요?'],
    ['retention','언제까지 보관하고 어떻게 삭제하나요?'],
    ['rights','내 정보를 어떻게 바꾸거나 삭제하나요?'],
] as const

const purposes = [
    ['가입과 로그인', '계정 식별자, 로그인 제공자와 이메일로 본인을 확인해요. 이메일 가입 시 비밀번호는 인증 서비스에서 처리해요. 소셜 로그인은 동의한 정보만 받아요.'],
    ['프로필과 기념일', '닉네임, 이메일, 생년월일을 등록해요. 상대에게는 생일의 월과 일만 보여요. 프로필 사진과 성별은 선택 사항이고, 성별은 후기 작성자 색상을 구분하는 데 사용해요.'],
    ['커플과 친구', '초대 정보, 연결 상태, 기념일, 친구 관계를 이용해 함께 기록할 사람과 추천을 볼 수 있는 범위를 정해요.'],
    ['지도와 방문 기록', '입력한 장소명, 주소, 장소 식별자, 방문일과 데이트 픽을 지도와 목록에 표시해요. 검색어와 선택한 지점의 좌표는 장소와 주소를 찾는 데 사용해요.'],
    ['사진과 후기', '선택한 사진과 촬영일, 별점, 후기와 태그를 저장해요. 이 기록을 바탕으로 우리 랭킹과 월간 리포트, 취향을 보여 드려요.'],
    ['두리 돌보기', '두리의 모습과 활동, 그림일기, 편지, 함께 올린 사진을 저장하고 두 사람이 같은 방에 있을 때 동작을 맞춰요.'],
    ['알림과 오류 대응', '알림 설정, 기기별 구독 정보와 푸시 토큰을 발송에 사용해요. 접속 정보, 오류 기록과 화면 로딩 시간은 문제를 찾고 성능을 개선하는 데 사용해요.'],
] as const

export function Policy({embedded=false}:{embedded?:boolean}){
    const effective = process.env.NEXT_PUBLIC_PRIVACY_EFFECTIVE_DATE
    return <div className={s.policy} id="privacy-top">
        <header>
            {!embedded && <h1>두리번 개인정보 처리방침</h1>}
            <small>{effective ? '시행일 '+effective : '마지막 수정일 2027년 1월 3일'}</small>
        </header>
        <section className={s.summary} aria-label="핵심 내용">
            <p><HeartHandshake aria-hidden/>연결한 상대와 데이트 기록을 함께 봐요.</p>
            <p><LockKeyhole aria-hidden/>발견에는 공유를 허용한 내용만 보여요.</p>
            <p><Trash2 aria-hidden/>앱 없이도 계정 삭제를 요청할 수 있어요.</p>
        </section>
        {!embedded && <nav aria-label="처리방침 목차">
            <h2>궁금한 내용 바로 찾기</h2>
            {topics.map(([id,label])=><a key={id} href={'#'+id}>{label}<ChevronRight size={16} aria-hidden/></a>)}
        </nav>}
        <section id="collection">
            <h2>{topics[0][1]}</h2>
            <dl>{purposes.map(([name,detail])=><div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}</dl>
        </section>
        <section id="sharing">
            <h2>{topics[1][1]}</h2>
            <h3>연결한 상대</h3>
            <p>닉네임이나 프로필 사진, 기념일이 바뀌면 상대방 알림함에 변경 소식이 표시돼요. 닉네임은 바꾸기 전 이름과 새 이름이 함께 표시될 수 있어요. 함께 기록한 장소와 사진, 두리의 방과 일기를 볼 수 있어요. 첫 방문 후기는 둘 다 작성해야 서로 볼 수 있어요. 재방문 후기는 작성한 뒤 바로 보여요.</p>
            <h3>친구와 다른 커플</h3>
            <p>마이 → 앱 설정 → 추천 공유 설정에서 공개 범위와 항목을 확인할 수 있어요. 발견에는 공개를 허용한 추천만 표시해요. 한 줄 후기는 작성자가 허용한 문장만 보여요.</p>
            <p>둘만 보는 사진, 방문 날짜, 동선과 메모는 발견에 올리지 않아요. 이미 올린 추천도 공유에서 제외할 수 있어요.</p>
        </section>
        <section id="providers">
            <h2>{topics[2][1]}</h2>
            <p>서비스를 제공하는 과정에서 아래 업체가 필요한 정보를 처리할 수 있어요.</p>
            <dl>
                <div><dt>로그인과 저장</dt><dd>Supabase는 계정 인증과 기록·파일 저장을, Vercel은 웹페이지와 서버 요청 처리를 담당해요. 소셜 로그인 시 선택한 제공자가 인증을 처리해요.</dd></div>
                <div><dt>지도와 검색</dt><dd>카카오는 장소 검색과 좌표에 맞는 주소 찾기를, OpenFreeMap은 지도 화면에 필요한 지도 데이터 제공을 담당해요.</dd></div>
                <div><dt>알림과 선택형 광고</dt><dd>Android에서는 Google Firebase를 이용해 알림을 보내요. 특별 간식은 현재 테스트 단계이며 수익용 광고는 제공하지 않아요.</dd></div>
            </dl>
        </section>
        <section id="device">
            <h2>{topics[3][1]}</h2>
            <p>지도에서 직접 고른 지점은 주소 확인에 사용해요. 사진을 올릴 때는 직접 선택한 파일을 사용해요. 기기나 브라우저 설정에서 사진과 알림 권한을 관리할 수 있어요.</p>
            <p>로그인 유지에는 쿠키를, 테마와 목록 보기 등 화면 설정에는 브라우저 저장 공간을 사용해요. 사이트 데이터를 지우면 로그인이 풀리고 설정이 초기화될 수 있어요. 서버에 저장한 기록은 그대로 남아요.</p>
        </section>
        <section id="retention">
            <h2>{topics[4][1]}</h2>
            <h3>읽은 알림</h3>
            <p>읽은 시점부터 14일 동안 보여 드리고, 이후 매일 진행하는 정리 작업에서 삭제해요. 이때 원본 후기나 장소는 지우지 않아요.</p>
            <h3>계정과 기록</h3>
            <p>계정과 기록은 서비스를 제공하는 동안 보관해요. 커플 연결을 끊거나 앱을 삭제해도 회원 탈퇴가 되지는 않아요.</p>
            <p>탈퇴 시 본인의 인증 정보, 사진과 기록을 삭제해요. 상대가 직접 작성한 기록은 남을 수 있어요. 법령상 보존해야 하는 정보는 별도로 보관한 뒤 보존 기간이 끝나면 파기해요.</p>
            <h3>탈퇴 요청</h3>
            <p>본인 확인과 중복 접수 방지를 위해 계정 식별자와 접수 일시, 처리 상태를 보관해요. 처리가 시작되기 전에는 탈퇴 화면에서 취소할 수 있어요. 취소하거나 계정 삭제가 끝나면 접수 기록을 지워요.</p>
            <h3>안전하게 관리하는 방법</h3>
            <p>전송 구간을 암호화하고 계정과 커플별로 접근 권한을 확인해요. 보관 목적이 끝난 전자 파일은 복구할 수 없도록 삭제해요.</p>
        </section>
        <section id="rights">
            <h2>{topics[5][1]}</h2>
            <p>마이에서 내 프로필을 수정할 수 있어요. 회원 탈퇴는 마이 → 계정 → 회원 탈퇴에서 요청하거나 아래 웹페이지를 이용해 주세요.</p>
            <p>본인 확인 후 7일 이내 처리를 목표로 하며 결과를 이메일로 안내해요. 로그인할 수 없으면 아래 문의 주소로 요청해 주세요. 비밀번호나 인증 코드는 보내지 마세요.</p>
            <Link href="/delete-account">회원 탈퇴 및 데이터 삭제 요청<ChevronRight size={16} aria-hidden/></Link>
        </section>
        <Contact/>
        {!embedded && <footer><a href="#privacy-top"><ArrowUp size={16} aria-hidden/>맨 위로</a><Link href="/">두리번으로 돌아가기</Link></footer>}
    </div>
}
