
export function Contact({deletion=false}:{deletion?:boolean}={}){
    const contact = process.env.NEXT_PUBLIC_PRIVACY_EMAIL || 'dev.deonyoung@gmail.com'
    return <section>
        <h2>개인정보 문의</h2>
        <p>{process.env.NEXT_PUBLIC_PRIVACY_OPERATOR || '두리번 운영팀'}에 개인정보 열람이나 정정, 삭제, 처리 정지, 동의 철회를 요청할 수 있어요. 법정대리인도 요청할 수 있어요. 본인 확인 후 처리 결과를 알려 드려요.</p>
        <a href={'mailto:'+contact+'?subject='+encodeURIComponent(deletion?'두리번 회원 탈퇴 및 계정 데이터 삭제 요청':'두리번 개인정보 문의')}>{contact}</a>
    </section>
}
