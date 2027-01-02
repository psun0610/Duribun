# Component Writing Rules

모바일 UI는 구현 전에 [TDS Mobile 공식 문서](https://tossmini-docs.toss.im/tds-mobile/)에서 해당 동작을 가장 먼저 확인한다. [하단 행동 배치](../DESIGN.md#하단-행동-배치)에 따라 전체 화면에서는 FixedBottomCTA.Single, 짧은 시트에서는 BottomCTA.Single을 쓴다. 두 버튼은 Double에 leftButton과 rightButton을 전달한다. 세로 배치는 layout="stack"을 쓴다. 기존 Button의 제출과 비활성 상태는 유지한다.

## 공통 폼 컨트롤

- 새 화면과 기존 화면 모두 `@/components/ui`에서 `Button`, `IconButton`, `Input`, `Select`, `Textarea`, `Checkbox`를 가져온다. 라벨을 함께 구성할 때는 `TextField`, `SelectField`, `TextareaField`를 쓸 수 있다. 도메인 컴포넌트는 이 요소들을 조합한다.
- `src`의 JSX에서 네이티브 폼 컨트롤을 직접 작성하면 ESLint가 실패한다. 각 네이티브 태그는 공통 구현 파일 한 곳만 허용한다. 체크박스는 내부에서 `Input`을 사용한다.
- 버튼의 기본 타입은 `button`이다. 폼 제출은 `type="submit"`을 적는다. 주요 행동은 `primary`, 보조 행동은 `secondary`, 기본 선택지는 `neutral`, 텍스트 행동은 `ghost`를 쓴다. 아이콘 버튼에는 접근성 이름을 제공한다.
- 일반 폼의 테두리, 여백, 포커스, 비활성 스타일은 [공통 폼과 버튼](../DESIGN.md#공통-폼과-버튼)에서 정한다. 지도 핀, 사진 타일, 별점, 내비게이션, 브랜드 로그인 등 고유 형태만 별도로 배치한다. `variant="custom"`은 자체 표면을 가진 조작에만 사용한다.
- 파일이나 숨김 입력에는 일반 입력창 스타일을 적용하지 않는다. 투명한 실제 입력 위로 여섯 칸을 그리는 초대 코드처럼 별도 표현이 필요할 때만 `unstyled`를 쓴다. 키보드 조작과 포커스 표시를 확인한다.
- 변경 후 린트와 단위 테스트를 실행한다. 개발 서버를 3897 포트로 열거나 `PORT`로 해당 포트를 지정하고 `node scripts/verify-form-controls.mjs`로 Edge와 WebKit을 검사한다.

## 공통 메뉴 목록

- 마이페이지나 바텀시트에서 작업을 고르는 목록은 `@/components/ui`의 `MenuList`와 `MenuItem`을 사용한다. 아이콘과 이름은 `icon`, `label`로 전달하고 상태나 보조 정보는 자식으로 넣는다.
- 상세 화면이나 입력 단계로 이동하는 항목은 기본 화살표를 유지한다. 즉시 실행하거나 확인만 요청하는 항목은 `showChevron={false}`를 사용한다. 정렬, 필터 등 선택 상태가 필요한 컨트롤은 기존 선택 컴포넌트를 사용한다.

## 공통 선택과 상태 표시

- 한 항목을 고르는 버튼 묶음은 `SegmentedControl`에 선택값과 옵션을 넘긴다. 여러 항목을 고르는 태그, 개별 스위치, 키보드 슬라이더는 각 컨트롤의 의미를 유지한다.
- 삭제·해제 등 확인이 필요한 작업은 `ConfirmSheet`를 쓴다. 열린 시트에서 내용만 바꿀 때는 `ConfirmActions`를 사용해 시트를 중첩하지 않는다.
- 목록이 비어 있을 때는 `EmptyState`, 요청이 실패한 경우에는 `ErrorState`를 사용한다. 재시도와 저장은 기능 화면에서 처리한다.
- 일반 검색은 `SearchField`, 커플 및 친구 코드 입력은 `InviteCodeInput`을 사용한다. 여섯 칸은 한 개의 입력 필드를 시각화한다. 보이는 칸은 label 밖에 두고 htmlFor로 입력 필드를 연결한다.
- `PageLoading`과 `JournalLoading`에서도 메뉴, 검색, 추천 선택과 같은 고정 요소는 실제 화면과 같은 컴포넌트를 사용한다. 데이터를 기다리는 동안은 입력과 제출을 막고 브라우저 테스트에서는 활성화된 필드를 확인한다.

## 공통 바텀시트

- 가져오는 경로는 `@/components/ui/BottomSheet`로 통일한다. BottomSheet가 손잡이, 제목, 닫기, 뒤로 가기, 포커스 복원, 하단 여백, 배경 클릭과 드래그 닫기, 종료 애니메이션을 담당한다. 각 화면에서는 내용과 필요한 높이만 조정한다.
- 기본값은 모바일 하단, 720px 이상에서는 가운데다. 내용에 맞춰 너비 최대 480px, 높이 최대 가용 공간의 90%로 구성한다. 장소 추가와 등록의 모든 단계는 `placement="bottom"`으로 고정한다. 여러 단계를 거치는 등록은 `multiStep`으로 손잡이를 생략한다. 본문에서 단계만 전환하고 새 시트를 중첩하지 않는다. 키보드와 함께 움직이는 하단 버튼 영역은 `data-sheet-actions`로 표시한다. 저장 중에는 `busy`로 닫기와 연속 제출을 막는다.
- 전체 화면 사진 뷰어, 일기장, 산책, 옷장 등 별도 표현이 필요한 화면은 유지한다. 새로 직접 대화상자를 만들 때는 공통 바텀시트를 쓸 수 없는 이유를 검토하고 [회귀 검사](../src/components/ui/BottomSheet/BottomSheet.test.ts)에 대상과 이유를 반영한다.
- 단일 선택은 `Select` 또는 `SelectField`를 사용한다. 선택지마다 고유한 값을 사용하고 라벨, 키보드 이동, 선택 상태, 닫기와 폼 전송을 함께 검증한다. 펼친 목록은 `listbox`이며 선택한 항목에는 체크 표시와 `aria-selected`를 쓴다. 네이티브 필드는 폼 전송과 검증에 사용한다. 다중 선택과 여러 줄을 한 번에 보여 주는 목록은 기존 네이티브 동작을 유지한다.
- 장소 기록과 후보 저장은 `node scripts/verify-register-steps.mjs`와 같은 명령의 `--webkit` 옵션으로 점검한다. 선택 조작은 `verify-picker.mjs`, 키보드에 따른 화면 변화는 `verify-keyboard-sheets.mjs`로 대조한다.

## Directory Separation

Component-related code must be separated by responsibility.

- Shared UI primitives live under `src/components/ui/`.
- App shell and cross-domain layout components may remain under
  `src/components/`.
- Domain-owned UI lives under `src/features/{domain}/components/`.
- Do not place new domain UI directly under `src/components/`.

```txt
ComponentName/
├─ ComponentName.tsx
├─ ComponentName.module.scss
├─ types/
│  └─ componentName.types.ts
├─ const/
│  └─ componentName.const.ts
├─ utils/
│  └─ componentName.utils.ts
├─ hooks/
│  └─ useComponentName.ts
└─ index.ts
```

## Component Rules

- Components must only contain rendering logic and simple event binding.
- Do not define complex types inside `.tsx` files.
- Do not define constants inside `.tsx` files unless they are trivial and used only once.
- Do not define reusable utility functions inside `.tsx` files.
- Do not place API calls directly inside components.
- Keep JSX readable and avoid deeply nested conditional rendering.
- Split large components into smaller components when JSX becomes hard to scan.

## Types Rules

- All component props, API response types, store types, and reusable object shapes must be placed in `types/`.
- Type files must use the `.types.ts` suffix.
- Props types should be named with the component name.

```ts
export interface ComponentNameProps {
    title: string;
    isOpen: boolean;
}
```

- Do not export unused types.
- Do not use `any`.
- Use `unknown` instead of `any` when the value type is unclear.

## Constants Rules

- All fixed values, option lists, labels, status maps, and config-like values must be placed in `const/`.
- Constant files must use the `.const.ts` suffix.
- Constants must use `UPPER_SNAKE_CASE`.

```ts
export const DEFAULT_VISIBLE_COUNT = 5;
export const TAB_OPTIONS = ['home', 'profile'] as const;
```

- Do not hard-code repeated strings, numbers, or option arrays inside components.

## Utils Rules

- Pure functions must be placed in `utils/`.
- Utility files must use the `.utils.ts` suffix.
- Utils must not depend on React hooks, browser state, or component state.
- Utils should receive all required values through parameters.
- Do not place side effects inside utils.

```ts
export const formatCount = (count: number) => {
    return count.toLocaleString();
};
```

## Hooks Rules

- Component-specific stateful logic must be placed in `hooks/`.
- Hook files must start with `use`.
- Hooks may use React hooks, Zustand, Recoil, router hooks, and query hooks.
- Hooks should return values and handlers needed by the component.
- Do not return unnecessary internal implementation details.

```ts
export const useComponentName = () => {
    const [isOpen, setIsOpen] = useState(false);

    const handleOpen = () => {
        setIsOpen(true);
    };

    return {
        isOpen,
        handleOpen,
    };
};
```

## Import Rules

- Import order must be:
    1. External libraries
    2. Shared modules
    3. Feature modules
    4. Local types
    5. Local constants
    6. Local utils
    7. Local hooks
    8. Styles

```ts
import { useState } from 'react';

import { Button } from '@/components/ui';

import type { ComponentNameProps } from './types/componentName.types';
import { DEFAULT_VISIBLE_COUNT } from './const/componentName.const';
import { formatCount } from './utils/componentName.utils';
import { useComponentName } from './hooks/useComponentName';

import styles from './ComponentName.module.scss';
```

## Naming Rules

- Component files must use PascalCase.
- Component names must use PascalCase.
- Hook names must start with `use`.
- Type files must use camelCase with `.types.ts`.
- Constant files must use camelCase with `.const.ts`.
- Utility files must use camelCase with `.utils.ts`.
- Boolean variables must start with `is`, `has`, `can`, or `should`.
- Event handlers must start with `handle`.

## State Rules

- UI-only state may stay in component-specific hooks.
- Shared state must use Zustand or Recoil.
- Do not store derived state if it can be calculated from props, store, or server data.
- Keep server state and client UI state separated.
- Do not mutate state directly.

## Export Rules

- Use named exports.
- Do not use default exports unless the existing project convention requires it.
- Each folder should expose public modules through `index.ts`.
- Do not export internal-only helpers from `index.ts`.

## Prohibited Patterns

- Do not write large components that contain types, constants, utils, hooks, and JSX in one file.
- Do not use `any`.
- Do not use magic numbers in JSX.
- Do not create new folders or abstractions without clear responsibility.
- Do not move code unrelated to the current task.
- Do not introduce new dependencies without explicit approval.

## Review Priority

When writing or modifying components, prioritize:

1. Correct responsibility separation
2. Type safety
3. Readability
4. Consistency with existing project style
5. Minimal diff

### 공통 UI 아이콘
버튼, 목록, 상태 표시와 스켈레톤에 쓰는 UI 아이콘은 항상 lucide-react에서 가져온다. 같은 의미에는 같은 아이콘을 사용하고 직접 SVG 경로를 그리거나 이모지로 대체하지 않는다. 브랜드 로고와 캐릭터 일러스트는 별도 자산으로 유지한다.

### 가로로 배치한 요소의 세로 중앙 정렬 (필수)
- 같은 행의 제목, 개수, 이름, 별점, 아이콘, 본문, 버튼은 크기와 굵기가 달라도 시각적 중심을 맞춘다. flex 또는 grid의 align-items: center를 기본으로 하고 기준선이나 임의의 위아래 여백에 의존하지 않는다.
- 본문이 여러 줄이거나 아래에 태그가 붙으면 이름과 별점은 본문 첫 줄의 세로 중앙에 맞춘다. 태그 때문에 중심이 내려가면 안 된다.
- 제목과 개수는 공통 countTitle 스타일을 사용한다. 간격은 --space-8, 개수는 보조색과 --weight-medium을 사용한다.
- 로딩 스켈레톤과 실제 내용, 기본·누름·비활성 상태에서 중심을 유지한다. 320·390·768px에서 실측한 첫 줄 중심 차이는 1 CSS px 이내여야 한다. 실제 글자와 아이콘의 시각적 정렬도 확인한다.

### 동일한 기능은 공통 화면과 컴포넌트로 제공 (필수)
같은 작업은 진입 위치와 관계없이 하나의 화면과 컴포넌트에서 처리한다. 선택한 대상과 복귀 위치만 인자로 전달하고 권한, 저장, 오류, 취소와 로딩 처리는 공유한다. 여러 대상 중 선택이 필요한 경우에만 선택 단계를 앞에 둔다. 장소·데이트 상세와 확대 사진의 방문 사진 관리는 PlacePhotoSettings를 사용한다.
