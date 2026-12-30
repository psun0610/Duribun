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

환경 변수 변경 후 새 빌드로 반영한다. 빌드와 환경 검사 후 제공자별로 실계정 인증과 앱 복귀를 확인한다.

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

Google과 네이버 모두 첫 프로필에서 이메일을 직접 입력한다.

#### Google 설정 및 검수

- Google OAuth 웹 클라이언트를 [서울 Supabase의 Google 제공자](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)에 연결했다. 인가 요청으로 이동하는 302 응답에서 요청 범위가 `email profile`뿐임을 확인했다. [Google의 기본 로그인 예외](https://support.google.com/cloud/answer/15549945?hl=en)에 따라 이 범위에서는 Testing 상태에서도 테스트 사용자 목록에 등록할 필요가 없다. 예외를 유지하려면 추가 권한을 요청하지 않는다.
- 2026-12-26 로컬 실계정으로 동의 취소, 프로필 화면 진입, 새로고침 후 세션 유지, 로그아웃과 재로그인을 확인했다. 운영 버튼은 Vercel의 `DURIBUN_GOOGLE_LOGIN`으로 제어하고 OAuth 앱 게시 상태는 Google Cloud 콘솔에서 별도로 관리한다. 동의 화면 브랜딩 보완이 남아 있다.

#### 네이버 설정 및 검수

1. [네이버 로그인 앱](https://developers.naver.com/docs/login/api/api.md)에 서울 프로젝트의 고정 콜백 `https://yjxlrgdijbyfwmkqhdid.supabase.co/auth/v1/callback`을 등록한다. 별명과 프로필 사진은 선택 항목이며 이메일 제공은 요구하지 않는다.
2. 서울 Supabase Auth에서 [사용자 지정 OAuth 2.0 제공자](https://supabase.com/docs/guides/auth/custom-oauth-providers)를 추가한다. 식별자는 앱의 `SUPABASE_AUTH_NAVER_PROVIDER_ID` 기본값인 `custom:naver`로 맞추고 이메일 없는 가입을 허용한다. 앱 복귀 주소는 `https://duribun.vercel.app/auth/callback`으로 고정한다.
3. 인가 URL은 `https://nid.naver.com/oauth2.0/authorize`, 토큰 URL은 `https://nid.naver.com/oauth2.0/token`, 사용자 정보 URL은 `https://duribun.vercel.app/api/auth/naver/userinfo`로 지정한다. 두리번 GET 경로는 Bearer 토큰으로 [네이버 프로필](https://developers.naver.com/docs/login/profile/profile.md)을 조회해 `response.id`를 최상위 `sub`로, 선택 제공된 별명과 HTTPS 사진을 `name`, `picture`로 반환한다.
4. 토큰 없는 GET의 401 응답과 캐시 차단을 확인한다. 운영 도메인에서 로그인과 프로필 저장을 확인하고 네이버 검수를 마친 후 버튼을 공개한다.

**2026-12-26 실계정 확인 기록(AUTH-01)**

서울 Supabase에 `custom:naver`를 OAuth 2.0과 PKCE로 등록하고 이메일 없는 가입을 허용했다. 네이버 앱에는 128×128px 로고를 등록했다. PC 웹 서비스 URL을 일시적으로 `http://localhost:3000`으로 설정하고 동의 취소 후 재시도했다. 별명과 사진 제공에 동의하지 않은 상태에서 프로필 화면 진입, 새로고침 후 세션 유지, 로그아웃과 재로그인을 확인한 뒤 서비스 URL을 `https://duribun.vercel.app`으로 복원했다. `state` 원문과 토큰 교환 파라미터는 직접 관찰하지 않았다. 프로필 저장, 운영 도메인 인증과 네이버 검수는 남아 있다.

**네이버 검수 제출 문안**

> 두리번은 두 사람이 함께 방문한 장소와 평가를 기록하는 서비스입니다. ‘네이버로 계속하기’를 선택하고 인증하면 첫 가입 시 이메일과 닉네임을 입력하고 프로필을 저장합니다. 제공에 동의한 별명은 수정 가능한 닉네임 초깃값으로 사용하며, 프로필 사진은 사용자가 선택하면 두리번 프로필에 표시합니다. 두 항목 모두 동의하지 않아도 닉네임을 직접 입력하고 사진 없이 가입할 수 있습니다.

제출용 캡처에는 운영 로그인 버튼, 네이버 동의 화면, 선택 항목 동의·미동의 각각의 프로필 입력 화면, 저장 후 프로필 표시 화면을 포함한다. 계정 식별 정보는 가린다.

## 장소 검색과 비공개 사진

- 카카오맵 사용 설정과 쿼터를 확인한다. 서버가 [키워드 검색](https://developers.kakao.com/docs/latest/en/local/dev-guide#search-by-keyword)을 호출하며 `KAKAO_LOCAL_API_BASE_URL` 기본값은 `https://dapi.kakao.com`이다. 검색 실패나 결과 없음은 직접 입력으로 이어진다.
- v2 마이그레이션 적용 후 `review-photos` 버킷은 비공개로 유지한다. 앱은 `/api/photo`에서 현재 커플의 접근 권한을 검사한다. 연결 잠금 중에는 사진을 제공하지 않는다. 친구·둘러보기 공유는 지원하지 않는다.

## 배포 확인

각 제공자에서 신규·기존 계정, 취소와 만료 후 재시도, 초대 대기 복원, 잠금 우선 처리와 로그아웃을 확인한다. 특히 카카오는 이메일 동의 없이 첫 프로필을 완료하고 다음 로그인 때 같은 공간에 복귀하는지 확인한다. 검색 쿼터와 사진 권한, 만료 정리 실행은 별도로 점검한다.

## 카카오톡 초대 공유

커플·친구 초대에 [Kakao JavaScript SDK](https://developers.kakao.com/docs/ko/kakaotalk-share/js-link) 2.8.5를 사용한다. 카카오 디벨로퍼스에서 서비스 도메인을 JavaScript SDK 도메인과 웹 링크 도메인에 등록하고 공개 JavaScript 키를 빌드 환경의 `NEXT_PUBLIC_KAKAO_JS_KEY`에 설정한 뒤 다시 빌드한다. 서버용 REST API 키는 여기에 넣지 않는다.

키가 없거나 SDK를 사용할 수 없으면 기기 공유창을 열고, 지원되지 않으면 링크 복사를 시도한다. 공유 취소 시 클립보드를 변경하지 않는다.
