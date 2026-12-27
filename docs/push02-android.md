# PUSH-02 · Android 앱 알림

운영 0.3.3(7)은 웹 푸시를 사용한다. 삼성 인터넷에서 브라우저 이름과 도메인이 노출된 사례가 있어 설치판에는 앱에서 직접 표시하는 경로를 추가했다. 0.3.4(8)는 무료 Spark 프로젝트 duribun-push 등록 후 다시 빌드했다. duribun-mobile/local/push02/duribun-0.3.4-fcm.apk에서 기존 서명과 앱 알림 설정을 확인했다. 서버 인증과 실수신은 미확인이다. 기존 QR은 유지한다.

## 연결 순서

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 프로젝트를 선택하고 [Android 앱 등록](https://firebase.google.com/docs/android/setup?hl=ko)에 패키지명 app.duribun.preview를 입력한다. google-services.json을 두리번 작업 공간의 duribun-mobile/local/firebase/에 보관한다. 서비스 계정 키는 앱에 넣지 않는다.
2. 동일 프로젝트의 [FCM HTTP v1](https://firebase.google.com/docs/cloud-messaging/send/v1-api)을 활성화한다. [발송 권한](https://docs.cloud.google.com/iam/docs/roles-permissions/firebasecloudmessaging) cloudmessaging.messages.create가 있는 전용 서비스 계정을 사용한다. [서버 인증 정보](https://firebase.google.com/docs/cloud-messaging/auth-server)의 project_id, client_email, private_key를 Vercel 서버 전용 환경 변수 PUSH_FCM_PROJECT_ID, PUSH_FCM_CLIENT_EMAIL, PUSH_FCM_PRIVATE_KEY로 설정한다. 키를 채팅, 저장소, 공개 환경 변수에 넣지 않는다. 기존 VAPID 설정도 유지한다.
3. 검증 환경에서 Supabase 20270121000000_native_push.sql 적용 후 웹 API와 발송기를 함께 반영한다. 인증 세션 및 DB 권한을 확인한다. 기존 Android 서명으로 다시 빌드한 뒤 twa/checks/VerifyNativePush.ps1을 기본 모드로 실행한다. -ExpectWebFallback은 설정 없는 빌드를 점검하는 용도다.
4. 기존 앱 위에 업데이트한 뒤 마이 → 알림에서 앱 수신으로 전환한다. 신규 사용자는 전체 허용부터 진행한다. 앱 권한 승인과 연결 성공 후 동일 브라우저의 기존 구독을 대체한다. 별도 프로필의 구독은 자동으로 식별할 수 없다. 전환 실패 시 기존 구독 상태를 다시 확인한다.

## 확인과 복구

- Supabase가 사용자, 설정, 발송 시각과 한도를 관리한다. FCM에는 식별자만 전달한다. 표시 전 서버를 다시 조회하므로 연결 지연이나 절전이 수신에 영향을 줄 수 있다. 기기별 작은 아이콘 색상은 다를 수 있다.
- 허가된 테스트 계정으로만 삼성 인터넷과 Chrome에서 잠금·절전·종료 후 수신, 두리번 발신자·하트 핀·도메인 미표시, 중복, 읽음, 탭 이동, 차단과 복구, 로그아웃과 계정 전환을 확인한다. 실수신 전 QR 교체 금지.
- 전환을 중단할 때는 앱 등록 해제와 웹 구독 재등록을 먼저 확인한다. 이미 교체된 웹 구독은 서버 코드만 되돌려도 자동 복구되지 않는다. 기존 앱 등록 처리 API는 이전이 끝날 때까지 유지한다.
