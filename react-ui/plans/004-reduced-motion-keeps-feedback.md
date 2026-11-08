# 004 — Reduced motion keeps feedback

- **Status**: TODO
- **Commit**: eb37375
- **Severity**: MEDIUM
- **Category**: Accessibility
- **Estimated scope**: 1 file (`src/index.css`), 1 block

## Problem

`src/index.css:395` nukes everything:

```css
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
```

Reduced motion means fewer and gentler animations, **not zero**: opacity/color
feedback (toast appearing, switch state, scrim) should survive so the UI still
communicates state.

## Target

```css
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{
    animation-duration:.01ms!important;animation-iteration-count:1!important;
    transition:opacity .15s ease,color .15s ease,background-color .15s ease!important;
  }
}
```

Movement (transform transitions) and keyframes are dropped; fades and color
changes remain, at a gentle 150ms.

## Repo conventions to follow

- Same file/block as the current rule; replace in place. No JS `useReducedMotion`
  exists and none should be added.

## Steps

1. `src/index.css` — replace the `prefers-reduced-motion` block with the target.

## Boundaries

- Do NOT touch component code.
- Do NOT remove the `!important` guards (inline animation delays need overriding).

## Verification

- **Mechanical**: `npx tsc -b --noEmit`, `npx oxlint`, `npm run build` — clean.
- **Feel check**: DevTools → Rendering → Emulate `prefers-reduced-motion: reduce`:
  sheets/modals appear without sliding, but toast/scrim/switch still fade or
  recolor rather than snapping.
- **Done when**: with reduced motion on, no element teleports without opacity/color feedback.
