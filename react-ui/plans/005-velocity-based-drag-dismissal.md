# 005 — Velocity-based drag dismissal

- **Status**: TODO
- **Commit**: eb37375
- **Severity**: MEDIUM
- **Category**: Interruptibility
- **Estimated scope**: 2 files (`src/components/ui/BottomSheet.tsx`, `src/components/ui/TransactionDetail.tsx`)

## Problem

Both drag-to-close sheets dismiss on **distance alone**:

- `BottomSheet.tsx` — `handleGrabUp`: `if (dy > 90) onClose();`
- `TransactionDetail.tsx` — `const THRESHOLD = 120;` … `onDragEnd`: `if (offset > THRESHOLD) onClose();`

A quick downward flick below the threshold "sticks" and springs back instead of
dismissing — the gesture should carry velocity.

## Target

Dismiss when the gesture is fast, regardless of distance:
`distância / tempo > 0.11 px/ms` **in the downward direction**, in addition to
the existing distance checks.

`BottomSheet.tsx` — add `const startTs = useRef(0);`, set `startTs.current = Date.now()`
in `handleGrabDown`, and in `handleGrabUp`:

```ts
const dt = Math.max(Date.now() - startTs.current, 1);
const fast = dy > 0 && dy / dt > 0.11;
if (dy > 90 || fast) onClose();
```

`TransactionDetail.tsx` — same `startTs` ref set in `onDragStart`; in `onDragEnd`:

```ts
const dt = Math.max(Date.now() - startTs.current, 1);
const fast = offset > 0 && offset / dt > 0.11;
if (offset > THRESHOLD || fast) { onClose(); } else { setOffset(0); }
```

(`offset` is positive downward; upward drags are rubber-banded at 0.3x and must
never dismiss.)

## Repo conventions to follow

- Ref-based gesture bookkeeping mirrors the existing `startY`/`dragStart` refs in
  the same components. No gesture libraries.

## Steps

1. `BottomSheet.tsx`: add `startTs` ref + the velocity condition.
2. `TransactionDetail.tsx`: add `startTs` ref + the velocity condition.

## Boundaries

- Do NOT change thresholds (90px / 120px) or rubber-band behavior.
- Do NOT add dependencies.

## Verification

- **Mechanical**: `npx tsc -b --noEmit`, `npx oxlint`, `npm run build` — clean.
- **Feel check** (real device or DevTools device mode):
  - Slow drag of 60px then release → snaps back open.
  - Quick 30px flick downward → dismisses.
  - Upward drag → rubber-bands and returns, never closes.
- **Done when**: fast short flicks close both sheets and slow partial drags still cancel.
