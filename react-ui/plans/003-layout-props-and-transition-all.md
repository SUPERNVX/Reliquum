# 003 — Layout-property animations & `transition: all`

- **Status**: TODO
- **Commit**: eb37375
- **Severity**: MEDIUM
- **Category**: Performance / Cohesion & tokens
- **Estimated scope**: 5 files (`src/index.css`, `DonutChart.tsx`, `BudgetBar.tsx`, `BarChart.tsx`, `MonthlyChart.tsx`)

## Problem

- `src/index.css:361` `.perm-wrap{…transition:max-height .4s cubic-bezier(.34,1.4,.64,1),opacity .3s ease…}`
  — raw easing outside the token system, longer than needed.
- `src/index.css:322` `.onboard-card{…transition:all .2s…}` and `:336`
  `.onboard-dot{…transition:all .3s var(--ease)}` — `transition: all` animates
  unintended properties off-GPU.
- `src/index.css:217` `.lg-bar u{…width:0;transition:width .9s var(--ease)}` and
  `:225` `.bd-bar u{…width:0;transition:width .9s var(--ease)}` — animated `width`
  (layout) driven from `DonutChart.tsx` / `BudgetBar.tsx` inline styles.
- `src/index.css:116` `.chart-tip{…transition:opacity .25s,left .3s var(--ease),top .3s var(--ease)}`
  driven by `left`/`top` inline styles in `BarChart.tsx` / `MonthlyChart.tsx`.

## Target

```css
/* src/index.css:361 — tokenized easing, snappier. max-height is KEPT: the banner
   sits in natural flow below the AppBar and must collapse its layout space. */
.perm-wrap{max-height:0;opacity:0;overflow:hidden;transition:max-height .3s var(--ease),opacity .25s var(--ease);pointer-events:none;padding:0 10px}

/* src/index.css:322 */
.onboard-card{…transition:transform .2s var(--ease),background .2s var(--ease),border-color .2s var(--ease)…}
/* src/index.css:336 */
.onboard-dot{…transition:width .3s var(--ease),background .3s var(--ease),border-radius .3s var(--ease)}

/* src/index.css:217 and :225 — compositor-friendly fill */
.lg-bar u{display:block;height:100%;border-radius:99px;width:100%;transform:scaleX(0);transform-origin:left;transition:transform .9s var(--ease)}
.bd-bar u{display:block;height:100%;border-radius:99px;width:100%;transform:scaleX(0);transform-origin:left;transition:transform .9s var(--ease)}

/* src/index.css:116 — tooltip moves via transform */
.chart-tip{position:absolute;left:0;top:0;transform:translate(-50%,0);…;transition:opacity .25s var(--ease),transform .3s var(--ease);…}
```

Component drivers (same revealed-flag pattern already in place via `useReveal`):

- `DonutChart.tsx` legend `<u>`: replace
  `width: revealed ? segs[i].pct.toFixed(1) + '%' : '0%'` with
  `transform: 'scaleX(' + (revealed ? segs[i].pct / 100 : 0) + ')'`.
- `BudgetBar.tsx` `<u>`: replace the width expression with
  `transform: 'scaleX(' + (revealed ? Math.min(pct, 100) / 100 : 0) + ')'`.
- `BarChart.tsx` and `MonthlyChart.tsx` tooltip: replace
  `style={{ left: tipPos.left, top: tipPos.top }}` with
  `style={{ transform: `translate(calc(${tipPos.left}px - 50%), ${tipPos.top}px)` }}`.

## Repo conventions to follow

- Tokens `--ease`/`--spring`/`--sheet` (`src/index.css:18-20`); never raw curves.
- `useReveal` (`src/hooks/useReveal.ts`) already owns the reveal timing — keep it.

## Steps

1. `src/index.css`: apply the four CSS targets above.
2. `DonutChart.tsx`, `BudgetBar.tsx`: swap width → `transform: scaleX(...)`.
3. `BarChart.tsx`, `MonthlyChart.tsx`: tooltip positioning → inline `transform`.

## Boundaries

- Do NOT change any duration value except `.perm-wrap` (.4s → .3s).
- Do NOT restructure the banner's flow placement.
- The `scaleX` pill-cap distortion on 4px bars is accepted (imperceptible).

## Verification

- **Mechanical**: `npx tsc -b --noEmit`, `npx oxlint`, `npm run build` — clean.
- **Feel check**: donut legend bars and budget bars still grow left-to-right with
  the same stagger; tooltips still glide between bars; permission banner still
  expands in place with a token easing.
- **Done when**: `rg "transition: *all|transition:all" src/` is empty and the
  banner/tooltips no longer animate layout properties.
