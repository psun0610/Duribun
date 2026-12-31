# Frontend Code Style Rules

## Tech Stack

- React
- TypeScript
- Zustand
- SCSS Modules for all component styling

Tailwind is installed and `src/app/tailwind.css` still exists, but **nothing
imports it and no component uses a Tailwind utility class**. Styling is SCSS
Modules only. Do not add Tailwind classes to JSX: they will silently do nothing
until someone re-imports the stylesheet.

## General

- Follow the existing project structure and naming conventions.
- Prefer small, focused components over large components.
- Do not introduce new libraries unless explicitly requested.
- Do not change unrelated files.
- Keep changes minimal and easy to review.

## TypeScript

- Do not use `any`.
- Prefer explicit types for props, API responses, and store state.
- Use `type` for unions and utility types.
- Use `interface` for object shapes that may be extended.
- Avoid unnecessary type assertions like `as`.
- Prefer `unknown` over `any` when the value type is not known.

## React

- Do not use `React.FC`.
- Use named exports for components and hooks.
- Component names must use PascalCase.
- Hook names must start with `use`.
- Keep business logic out of JSX when possible.
- Extract repeated UI or logic only when it improves readability.
- Avoid unnecessary `useMemo` and `useCallback`.
- Always adhere to ES6 syntax.
- Use arrow functions instead of the `function` keyword.

## State Management

- Use local state for UI-only state.
- Use Zustand only when state is shared across components.
- Do not store derived state if it can be computed from existing state.
- Keep server data separate from client UI state.
- Do not mutate store state directly.

## Styling

- Follow [DESIGN.md](../DESIGN.md) for Duribun's product visual language.
- Use SCSS Modules for layout, spacing, responsive rules, states, safe-area
  handling, custom shadows, and design-token composition.
- Use nested SCSS selectors where they clarify ownership, keeping nesting shallow.
- Store reusable styling variables in `src/styles/variables.scss`.
- Expose them as CSS custom properties in `src/styles/globals.scss`.
- Design mobile-first and account for responsive behavior before desktop polish.
- Account for cross-browser behavior, especially iOS Safari.
- Follow the styling approach already used in the target file.
- Avoid inline styles unless the value is dynamic.
- Use semantic class names when CSS Modules are used.
- Keep layout styles close to the component that owns the layout.
- Avoid hard-coded magic numbers unless they match the design system.

## API / Async

- Define request and response types.
- Handle loading, empty, and error states.
- Avoid duplicate API calls.
- Keep API functions separate from UI components.
- Do not silently swallow errors.

## Naming

- Use clear, domain-based names.
- Avoid vague names like `data`, `item`, `temp`, `info` unless the scope is very small.
- Boolean names should start with `is`, `has`, `can`, or `should`.
- Event handlers should start with `handle`.

## File Structure

- One main component per file.
- Keep shared UI primitives in `src/components/ui`.
- Keep domain-specific UI in `src/features/{domain}/components`.
- Keep app shell or cross-domain layout components in `src/components`.
- Co-locate small helper functions if they are only used in one file.
- Move shared utilities to a common utility folder.
- Keep barrel exports consistent with the existing project.

## Before Commit

- Run lint.
- Run type check.
- Run tests if related code has tests.
- Do not commit console logs, commented-out code, or temporary code.

## Review Priorities

When modifying code, prioritize in this order:

1. Correctness
2. Type safety
3. Readability
4. Consistency with existing code
5. Minimal diff

## 화면 로딩

- 직접 진입과 새로고침에서도 실제 화면과 같은 제목, 메뉴, 입력 항목을 먼저 보여 준다. 권한과 기존 값을 확인할 때까지 저장 동작은 비활성화한다.
- 같은 요청으로 도착하는 값은 묶고 이미지와 별도 요청은 독립적으로 표시한다. 재조회 중인 같은 기록은 유지하되 계정과 공개 범위가 바뀌면 이전 내용을 재사용하지 않는다.
- 스켈레톤은 공간을 먼저 확보하고 150ms 후에 표시한다. 로딩이 끝날 때 진입 모션을 되풀이하지 않는다.
- 개발 서버에서 `node scripts/verify-journal-loading.mjs`와 `node scripts/verify-page-entry.mjs`로 초기 화면과 전환을 확인한다. PORT는 개발 서버와 맞춘다.
