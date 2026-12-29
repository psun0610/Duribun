# Component Writing Rules

## 공통 폼 컨트롤

- 새 화면과 기존 화면 모두 `@/components/ui`에서 `Button`, `IconButton`, `Input`, `Select`, `Textarea`, `Checkbox`를 가져온다. 라벨을 함께 구성할 때는 `TextField`, `SelectField`, `TextareaField`를 쓸 수 있다. 도메인 컴포넌트는 이 요소들을 조합한다.
- `src`의 JSX에서 네이티브 폼 컨트롤을 직접 작성하면 ESLint가 실패한다. 각 네이티브 태그는 공통 구현 파일 한 곳만 허용한다. 체크박스는 내부에서 `Input`을 사용한다.
- 버튼의 기본 타입은 `button`이다. 폼 제출은 `type="submit"`을 적는다. 주요 행동은 `primary`, 보조 행동은 `secondary`, 기본 선택지는 `neutral`, 텍스트 행동은 `ghost`를 쓴다. 아이콘 버튼에는 접근성 이름을 제공한다.
- 일반 폼의 테두리, 여백, 포커스, 비활성 스타일은 [공통 폼과 버튼](../DESIGN.md#공통-폼과-버튼)에서 정한다. 지도 핀, 사진 타일, 별점, 내비게이션, 브랜드 로그인 등 고유 형태만 별도로 배치한다. `variant="custom"`은 자체 표면을 가진 조작에만 사용한다.
- 파일이나 숨김 입력에는 일반 입력창 스타일을 적용하지 않는다. 투명한 실제 입력 위로 여섯 칸을 그리는 초대 코드처럼 별도 표현이 필요할 때만 `unstyled`를 쓴다. 키보드 조작과 포커스 표시를 확인한다.
- 변경 후 린트와 단위 테스트를 실행한다. 개발 서버를 3897 포트로 열거나 `PORT`로 해당 포트를 지정하고 `node scripts/verify-form-controls.mjs`로 Edge와 WebKit을 검사한다.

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
