# 두리번 v2 외부 서비스 설정

적용 기준은 [기능 명세 F01·F02](./prds/duribun-feature-spec-v2.md)와 v2 비공개 기록 정책이다. 실제 키는 저장소나 이슈에 넣지 않는다.

## 앱과 Vercel 빌드

로컬에서는 `.env.example` 키 목록을 사용하고, Vercel에서는 배포 대상별 환경 변수에 지정한다. 카카오·Google·네이버 OAuth 클라이언트 ID와 시크릿은 Supabase Auth에 등록한다. 앱의 환경 검사에는 해당 시크릿을 요구하지 않는다.

| v2 필수값 | 용도 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 같은 Supabase 프로젝트의 API 주소와 공개 키 |
| `NEXT_PUBLIC_SITE_URL` | 로그인한 앱과 같은 HTTPS 원점. 로컬만 HTTP 허용. 예시는 `http://localhost:3000` |
| `SUPABASE_SERVICE_ROLE_KEY` | 비공개 사진과 정리 작업에 쓰는 서버 전용 키 |
| `KAKAO_REST_API_KEY` | 서버의 카카오 장소 검색과 결과 확인 |
| `CRON_SECRET` | `/api/cron/couple-cleanup` 인증. 누락하면 만료된 데이터 정리가 중단된다 |

로컬에서는 `npm run validate:env`로 파일을 검사한다. Vercel 또는 CI에서는 환경 변수를 주입한 뒤 빌드에 앞서 다음 명령을 실행할 수 있다. 기존 빌드 스크립트에는 자동으로 연결되지 않는다.

```sh
node scripts/validate-env.mjs --runtime && npm run build
```

환경 변수 변경 후 새 빌드로 반영한다. Vercel 빌드 성공과 환경 검사 결과는 실계정 인증 완료를 보장하지 않는다. 이 변경에서 실제 OAuth 왕복은 검증하지 않았다.

## 로그인 중계와 복귀

1. 각 제공자의 로그인 앱에 Supabase가 표시하는 콜백을 등록한다. 서울 프로젝트라면 해당 프로젝트의 `https://<project-ref>.supabase.co/auth/v1/callback` 주소를 사용한다.
2. Supabase Auth의 Site URL에는 앱 원점을, Redirect URLs에는 쿼리가 없는 정확한 `https://duribun.vercel.app/auth/callback`을 등록한다. 로컬과 미리보기에는 각 원점의 동일한 경로를 따로 등록한다. OAuth 복귀 경로는 콜백 전용 HttpOnly·SameSite=Lax 쿠키에 10분간 저장하고 성공 또는 실패 시 지운다. 기존 링크와 이메일 로그인은 `next` 쿼리를 우선한다.
3. 로그인은 제공자를 거쳐 Supabase로 돌아온다. 앱 콜백은 인증 코드를 세션으로 교환하고 프로필과 소속을 확인한 후 허용된 앱 경로로 복귀한다. 대기 중인 초대와 연결 잠금이 일반 목적지보다 우선한다.
4. 이메일 링크 로그인은 개발 서버에서 사용할 수 있다. 그 외에는 승인된 비운영 시험 환경만 `DURIBUN_TEST_EMAIL_LOGIN=true`로 설정한다. Vercel Production에서는 사용하지 않는다. Supabase의 운영 로그인 제공자 설정도 별도로 확인한다.

### 카카오

- Supabase 인가 응답이 이메일 범위를 자동 추가할 수 있다. 서버는 프로젝트의 302 응답에서 카카오 인가 경로와 콜백을 확인하고 `state`를 유지한 채 `scope`만 설정한다. 재검수 시 카카오로 향하는 최종 요청의 범위를 확인한다.

- 카카오 로그인 활성화 후 REST API 키와 카카오 로그인 시크릿을 Supabase Kakao에 등록한다. 카카오 동의 항목에서 프로필 사진과 닉네임을 선택 동의로 설정한다.
- 일반 앱 기본 요청은 `profile_image profile_nickname`이다. Supabase Kakao에서 **Allow users without an email**을 켠다. [Supabase 카카오 로그인 안내](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao)에 따라 이메일 권한이 없는 앱에서도 가입을 허용한다.
- 이메일을 받지 못하면 첫 프로필의 이메일 입력란이 비어 있다. 사용자가 직접 입력한 유효한 주소와 닉네임이 있어야 다음 화면으로 이동한다. 카카오에서 이메일을 받으면 해당 값으로 고정한다. 프로필에 직접 입력한 이메일은 인증용 이메일 링크를 발송하지 않는다.
- 비즈 앱 전환 후 `account_email` 동의 항목을 실제로 사용할 수 있을 때만 `KAKAO_REQUEST_ACCOUNT_EMAIL=true`를 지정한다. 기본값은 `false`다. KOE205 발생 시 실제 요청 권한과 카카오 동의 항목을 대조한다.

### Google과 네이버

Vercel Production의 로그인 화면에는 기본으로 카카오만 표시한다. 각 제공자의 연동을 검증한 뒤 Production 환경에서 `DURIBUN_GOOGLE_LOGIN=true` 또는 `DURIBUN_NAVER_LOGIN=true`로 지정하고 재배포하면 해당 버튼이 표시된다. 로컬과 Preview에는 세 버튼을 모두 표시한다. 이 설정은 로그인 화면에만 적용된다.

[Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)은 Supabase Google 제공자에 등록한다. Google과 네이버 모두 첫 프로필에서 이메일을 직접 입력한다.

#### 네이버 설정 및 검수

1. [네이버 로그인 앱](https://developers.naver.com/docs/login/api/api.md)에 서울 프로젝트의 고정 콜백 `https://yjxlrgdijbyfwmkqhdid.supabase.co/auth/v1/callback`을 등록한다. 별명과 프로필 사진은 선택 항목이며 이메일 제공은 요구하지 않는다.
2. 서울 Supabase Auth에서 [사용자 지정 OAuth 2.0 제공자](https://supabase.com/docs/guides/auth/custom-oauth-providers)를 추가한다. 식별자는 앱의 `SUPABASE_AUTH_NAVER_PROVIDER_ID` 기본값인 `custom:naver`로 맞추고 이메일 없는 가입을 허용한다. 앱 복귀 주소는 `https://duribun.vercel.app/auth/callback`으로 고정한다.
3. 인가 URL은 `https://nid.naver.com/oauth2.0/authorize`, 토큰 URL은 `https://nid.naver.com/oauth2.0/token`, 사용자 정보 URL은 `https://duribun.vercel.app/api/auth/naver/userinfo`로 지정한다. 두리번 GET 경로는 Bearer 토큰으로 [네이버 프로필](https://developers.naver.com/docs/login/profile/profile.md)을 조회해 `response.id`를 최상위 `sub`로, 선택 제공된 별명과 HTTPS 사진을 `name`, `picture`로 반환한다.
4. 토큰 없는 GET의 401 응답과 캐시 차단을 확인한다. 네이버 인가 요청과 콜백의 `state` 일치 및 토큰 교환 시 `state` 전달 요건 충족 여부는 실계정으로 확인하지 않았다. 운영 버튼을 열기 전에 실제 토큰 발급, 세션 생성, 이메일 직접 입력, 같은 계정 재로그인과 동의 취소를 검증한다.

## 장소 검색과 비공개 사진

- 카카오맵 사용 설정과 쿼터를 확인한다. 서버가 [키워드 검색](https://developers.kakao.com/docs/latest/en/local/dev-guide#search-by-keyword)을 호출하며 `KAKAO_LOCAL_API_BASE_URL` 기본값은 `https://dapi.kakao.com`이다. 검색 실패나 결과 없음은 직접 입력으로 이어진다.
- v2 마이그레이션 적용 후 `review-photos` 버킷은 비공개로 유지한다. 앱은 `/api/photo`에서 현재 커플의 접근 권한을 검사한다. 연결 잠금 중에는 사진을 제공하지 않는다. 친구·둘러보기 공유는 지원하지 않는다.

## 배포 확인

각 제공자에서 신규·기존 계정, 취소와 만료 후 재시도, 초대 대기 복원, 잠금 우선 처리와 로그아웃을 확인한다. 특히 카카오는 이메일 동의 없이 첫 프로필을 완료하고 다음 로그인 때 같은 공간에 복귀하는지 확인한다. 검색 쿼터와 사진 권한, 만료 정리 실행은 별도로 점검한다.
