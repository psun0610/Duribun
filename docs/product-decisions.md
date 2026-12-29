# Duribun Product Decisions

## Scope

Duribun is a private couple place review app with selective sharing to friend couples and public discovery.

## Core Model

- Places are global records.
- Couple-specific place state is stored separately from the global place.
- Reviews are individual: each partner writes their own category-specific rating metrics, tags, one-line review, and photos.
- Each review stores a representative rating calculated from its current rating metrics.
- Public rating is the average of the partners' representative review ratings.
- Rating metric definitions are category-specific and expected to change over time, so they must be modeled as extensible keyed metrics rather than hard-coded DB columns.

## Review Status Copy

For a couple place:

- Neither partner reviewed: `이 장소는 어땠나요?`
- Only current user reviewed: `상대를 기다리는 중...`
- Only partner reviewed: `상대가 기다리고 있어요`
- Both reviewed: show completed review state.

## Sharing Rules

Each couple place can be public or private.

Publicly visible fields:

- Place name
- Category
- Average rating
- Tags
- Place/food photos

Private fields:

- One-line reviews
- Couple/private photos
- Individual rating metrics

Public eligibility requires:

- Couple place is marked public.
- Both partners completed reviews.
- At least one `place_food` photo exists.
- The couple is active.

Explore eligibility additionally requires:

- Kakao-matched place, or
- Manually created place approved for explore.

## Home map

- Start at the latest dated visit. If it has no location or all visits are undated, use the newest located record by place registration or visible review creation time. A date pick may provide a fallback location without adding a visit. Use the nationwide view when no record has a usable location. Keep undated visits in the same collection.

## Restaurant ratings

- Use taste, atmosphere, value and satisfaction for new and edited restaurant reviews. Keep the original cleanliness label and score on existing reviews until re-evaluation. Never prefill the atmosphere rating with a cleanliness score.

## Photos

- Reviews can be saved or edited with no photos. Removing the last photo keeps the review.
- The place gallery groups photos from both partners. Their review text stays separate. Only the uploader can remove a photo or change its sharing preference. The other partner's photos remain hidden until both reviews are complete.
- For an undated visit, suggest the earliest valid original capture date from the successfully added photos. Only update the visit after confirmation. File modification time is never a visit date.
- Every photo must be classified as either `place_food` or `couple_private`.
- Only `place_food` photos can appear outside the couple space.

## Tags

Tags are category-specific selectable tags, with optional custom tag support at the app layer.

Initial tag examples:

- Restaurant: `맛있어요`, `가성비 좋아요`, `분위기 좋아요`, `예약 추천`, `웨이팅 있음`, `기념일 추천`
- Cafe: `커피 맛집`, `디저트 맛집`, `조용해요`, `사진 잘 나와요`, `작업 가능`, `뷰 좋아요`
- Activity: `재밌어요`, `초보 가능`, `실내`, `야외`, `비 오는 날 추천`, `예약 필요`
- Common: `재방문 의사 있음`, `대화하기 좋아요`, `데이트 코스 추천`

## Rating Metrics

Reviews use multiple category-specific rating metrics. The current initial metric set is:

- Restaurant: taste, cleanliness, value, satisfaction
- Cafe: coffee, dessert, mood, seat comfort, satisfaction
- Activity: fun, accessibility, value, satisfaction

Each metric is scored from 0.5 to 5.0 in 0.5 increments. A review's representative rating is the average of its metric scores rounded to one decimal place. Public and friend-facing surfaces expose only the couple-level average representative rating, not the individual metric breakdown.

## Couple Lifecycle

- A user can create a couple invite code when not connected.
- Another user can join by entering that invite code.
- Couple invite code and friend code are separate.
- Couple disconnect can be requested by either partner.
- On disconnect request, the couple space is immediately locked.
- Any partner can cancel within 7 days to restore access.
- After 7 days, couple data is deleted.
- During disconnect pending, friend and explore exposure stops.

## Friends

- Friend relationship is couple-to-couple.
- Each couple has a friend code.
- Entering another couple's friend code immediately creates the friendship.
- No approval flow is required.
- Friend code can be regenerated.
- Regenerating friend code does not remove existing friendships.
- Friend recommendation tab shows friend couple names.
- Friend couple filter toggles are saved per individual user.

## Place Registration

- Primary registration uses Kakao Local keyword search.
- Store Kakao place id, name, category hint, address, road address, coordinates, and place URL.
- Manual place creation is allowed.
- Manual places can appear in friend recommendations.
- Manual places require review/approval or Kakao matching before appearing in explore.

## Auth

Use Supabase Auth with Kakao, Naver, and Google providers. Email auth can remain enabled for development and testing.
Kakao auth requests `account_email`; when Kakao returns an email, use it as the app profile email and disable editing in the profile setup form. Other social auth providers do not use provider email as the app profile email. After social sign-in, the profile setup form asks for email directly while pre-filling nickname and avatar when the provider returns them.
Profile setup is a two-step form: identity (email, nickname) then profile photo.
A profile photo is **required**, not optional. The photo is uploaded to the
`profile-avatars` bucket and only its public URL is stored on `profiles.avatar_url`.
This tightens the original MVP story, which treated the avatar as optional.

The login page must validate the current session before rendering. If the user already has a valid session, route them to the requested `next` path when present, otherwise continue into profile setup. If the refresh token is stale or expired, clear the stale auth cookies and keep the user on the login screen so they can sign in again. OAuth and email login flows must preserve `next` through the callback so users return to the destination they originally requested.

### Android 0.3.6 로그인 복귀

인증 탭에서 앱 링크를 처리하지 못해 운영 사이트의 /auth/callback이 직접 열릴 수 있다. Android 외부 브라우저에서 로그인 흐름 쿠키와 PKCE 검증 쿠키가 모두 없고 정상 형식의 code 하나만 전달된 경우 앱 복귀를 시도한다. 브라우저가 자동 실행을 막으면 복귀 버튼을 사용한다. 앱 설치 여부나 로그인 시작 위치를 쿠키만으로 확정할 수 없으므로 다른 브라우저에서 연 링크도 이 화면에 도달할 수 있다. 세션 교환과 원래 목적지 복원은 로그인을 시작한 WebView에서 처리한다.
