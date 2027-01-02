# 두리번 앱 심사 준비

웹은 개인정보 처리 안내와 탈퇴 접수·상태 조회·취소까지만 제공한다. 스토어 제출, 실계정 삭제 및 Apple 로그인 활성화는 별개다.

## 사용자 경로
- 로그인 화면, 회원가입, 마이 앱 설정에서 /privacy. 앱을 설치하지 않아도 /delete-account에서 삭제 범위와 절차를 열람할 수 있다.
- 마이 → 계정 → 회원 탈퇴. 로그인한 본인에게만 명시적인 확인 후 요청을 접수한다. 로그인할 수 없다면 dev.deonyoung@gmail.com으로 접수한다. 암호나 일회용 코드는 수집하지 않는다.
- 7일은 본인 확인 후 처리 목표 초안이다. 실제 응대 가능한 기간, 운영자 표기, 시행일, 국외 이전 국가·시점·방법·항목과 수탁사별 보관기간, 보안 로그 및 백업 만료, SDK별 데이터 수집, 사용자 권리 행사와 분쟁 해결 창구를 확정한 뒤 공개한다. 공개 후 로그인 없는 브라우저에서 두 주소를 검사한다.

## 운영자 처리
- DB 관리자 전용 대기 목록에서 requested_at 순으로 확인한다. 일반 계정은 본인 요청의 접수 일시와 진행 상태만 조회하고 처리가 시작되기 전에만 취소할 수 있다. 메일 접수는 인증된 계정 소유자와 대조한다.
- 심사 전에 실제 삭제 및 완료 통지 절차를 격리 계정으로 검증해야 한다. 소유자 확인 후 관리자만 duribun.claim_deletion(user_id, requested_at)을 호출한다. 취소 또는 재접수와 경합하므로 정확한 원본 접수 시각을 넘기고 true인 경우만 처리를 시작한다. false면 처리를 중단하고 담당자와 상태를 대조한다. Apple 철회 후 apple_revoked_at을 기록한다. 접수 자체로 완료 표시를 하지 않는다.
- 처리 전 프로필 외래키의 RESTRICT, 커플 참조와 공유 기록을 조사하고 상대의 기록 및 권한이 유지되는지 대조한다. 커플 해제와 탈퇴는 별개다. 일괄 CASCADE 변경이나 관리자 Auth 계정만 먼저 삭제하는 작업을 금한다.
- 처리 시 계정 재접속 및 예약 발송 차단, 소셜 연동과 세션 철회, 본인 파일 및 썸네일, 공개 추천과 관계, 토큰, 후기, 일기, 개인정보와 인증 정보 순으로 삭제와 비식별 처리를 검증한다. 중간 실패는 재시도하고 연결된 상대의 데이터와 미공개 데이터가 노출되지 않는지 확인한다. 완료 시 이메일로 알리고 불필요한 처리 정보를 폐기한다.

## Apple
- Apple Developer의 앱 ID, Sign in with Apple 기능, 웹용 Services ID 및 도메인과 Supabase 프로젝트의 HTTPS /auth/v1/callback 등록이 필요하다. 앱으로의 복귀는 두리번 /auth/callback을 사용한다.
- 키는 비밀 관리 환경에만 보관한다. Supabase Apple 제공자 설정에 Services ID와 유효한 client secret을 입력한다. 만료 전에 갱신하고 비공개 이메일 릴레이 송신 도메인을 검증한다.
- 대한민국 개발자는 서버 간 알림 엔드포인트 등록과 실제 이벤트 검증, 사용자 탈퇴 시 Apple 토큰 철회를 구현하고 검수해야 한다. Supabase 로그아웃만으로 Apple 연동이 철회되지는 않는다. 키를 파일이나 대화로 공유하지 않는다.
- 실제 로그인 가능 상태에서만 DURIBUN_APPLE_LOGIN=true를 사용한다. 개발 허용 목록이 설정돼 있으면 DURIBUN_DEV_LOGIN_PROVIDERS에도 apple을 추가한다. 기기별 분기는 두지 않는다. 별도 개발 작업본에만 미연결 상태를 비활성 버튼으로 미리 보여 준다.
- iOS 및 Android 실제 기기에서 동의, 메일 가리기, 취소, 최초 가입, 재로그인, 기존 사용자 충돌, 탈퇴 요청 복귀를 검증한다. 구버전 설치판의 브라우저 복귀도 확인한다.

[Google 계정 삭제](https://support.google.com/googleplay/android-developer/answer/13327111?hl=ko) · [Apple 계정 삭제](https://developer.apple.com/support/offering-account-deletion-in-your-app/) · [Supabase Apple 로그인](https://supabase.com/docs/guides/auth/social-login/auth-apple)
