# 006 — Missed opportunities: chart tween, balance swap, focus border

- **Status**: TODO
- **Commit**: eb37375
- **Severity**: LOW (additive polish)
- **Category**: Missed opportunities
- **Estimated scope**: 3 files (`src/index.css`, `src/pages/HomeView.tsx`, chart CSS)

## Problem

Three state changes teleport where a short transition would prevent a jarring swap:

1. **Chart bars snap** when toggling Week/Month. `src/index.css:111` `.bar{…height:var(--h);…transition:background .3s}` and the `.mbar-bar` rule only transition background — heights jump while the `seg-thumb` glides elegantly next to them.
2. **Hero balance teleports** on currency switch, privacy toggle, and new transactions (`HomeView.tsx` renders `balIntFmt` directly). A short swap animation gives the app's key number its moment.
3. **`search-bar:focus-within`** changes border color instantly (`src/index.css` `.search-bar` has no transition) while `.cat-input:focus` has `transition:border-color .2s` — micro-inconsistency.

## Target

```css
/* src/index.css:111 — tween heights on data/mode change (growY keyframes unaffected: they animate transform) */
.bar{…transition:background .3s,height .35s var(--ease)}
/* same for the monthly bars */
.mbar-bar{…transition:background .3s,opacity .3s,height .35s var(--ease)}

/* src/index.css — balance swap (runs on mount and whenever the displayed value changes) */
@keyframes balIn{from{opacity:0;transform:translateY(5px)}}
.balance{…animation:balIn .28s var(--ease)}

/* src/index.css — search bar focus parity with .cat-input */
.search-bar{…transition:border-color .2s var(--ease)}
```

`HomeView.tsx` — make the swap replay when the displayed number changes by
keying the balance block on its formatted value:

```tsx
<div className="balance" key={balIntFmt}>
```

(`balIntFmt` is `'••••'` under privacy and the grouped integer otherwise, so
every visible change remounts and replays `balIn`; unchanged values keep the same
key and do not animate. No state is stored inside the element.)

## Repo conventions to follow

- Keyframes live alongside their component rules in `src/index.css` (cf.
  `riseIn`/`pop`/`txNew`); duration under 300ms, easing `var(--ease)`.

## Steps

1. `src/index.css`: add `height .35s var(--ease)` to `.bar` and `.mbar-bar` transitions.
2. `src/index.css`: add `@keyframes balIn` + `animation:balIn .28s var(--ease)` on `.balance`.
3. `src/pages/HomeView.tsx`: `key={balIntFmt}` on the `.balance` div.
4. `src/index.css`: `transition:border-color .2s var(--ease)` on `.search-bar`.

## Boundaries

- Do NOT animate `growY`/`riseIn` timings.
- Do NOT add number-counting JS (crossfade-style swap only).

## Verification

- **Mechanical**: `npx tsc -b --noEmit`, `npx oxlint`, `npm run build` — clean.
- **Feel check**: toggle Week↔Month — bars glide to their new heights; switch
  currency — the balance swaps with a quick fade-up instead of snapping; focus
  the search field — the border eases to accent like the category inputs.
- **Done when**: all three swaps animate and nothing else changed visually.
