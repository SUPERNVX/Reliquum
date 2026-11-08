# 002 — No `scale(0)`, softer press scales

- **Status**: TODO
- **Commit**: eb37375
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 1 file (`src/index.css`), ~11 rules

## Problem

- `src/index.css:248` `.tab::before{…transform:translateX(-50%) scale(0);…}`
  — the active-tab pill **grows from nothing** (`scale(0)` is never physical) and
  `:253`-area `.tab.is-active::before{transform:translateX(-50%) scale(1)}` has no opacity.
- `src/index.css:66` `.icon-btn .badge.off{opacity:0;transform:scale(0)}` — same.
- Press scales are deeper than the 0.95–0.98 subtle range and inconsistent
  (.85/.88/.9/.92/.93): `:64` `.icon-btn:active` `.9`, `:68` `.avatar:active` `.9`,
  `:88` `.eye:active` `.88`, `:134` `.detail-close:active` `.9`, `:169`
  `.cat-swatch:active` `.88`, `:176` `.icon-pick:active` `.92`, `:252`
  `.tab:active svg` `.85`, `:255` `.fab:active` `.88`, `:281` `.key:active` `.93`.

## Target

Appearances come from `opacity 0` + a slight scale, never zero:

```css
/* src/index.css:248 — target */
.tab::before{content:'';position:absolute;top:7px;left:50%;transform:translateX(-50%) scale(.9);opacity:0;width:48px;height:48px;border-radius:17px;background:color-mix(in srgb,var(--ink) 7%,transparent);transition:transform .4s var(--spring),opacity .25s var(--ease)}
.tab.is-active::before{transform:translateX(-50%) scale(1);opacity:1}

/* src/index.css:66 — target */
.icon-btn .badge.off{opacity:0;transform:scale(.9)}
```

Press scales — contained softening (the deep press is part of the app's playful
personality, so stay at the playful end of the range):

| Rule | from | to |
|---|---|---|
| `:64` `.icon-btn:active` | .9 | .93 |
| `:68` `.avatar:active` | .9 | .93 |
| `:88` `.eye:active` | .88 | .92 |
| `:134` `.detail-close:active` | .9 | .93 |
| `:169` `.cat-swatch:active` | .88 | .92 |
| `:176` `.icon-pick:active` | .92 | .94 |
| `:252` `.tab:active svg` | .85 | .9 |
| `:255` `.fab:active` | .88 | .92 |
| `:281` `.key:active` | .93 | .95 |

Leave untouched: `.chip` .94, `.cat-chip` .95, `.filter-pill` .95, `.detail-btn`
.96, `.cta` .97, `.confirm-btns button` .96, `.onboard-card` .97.

## Repo conventions to follow

- `src/index.css:149` `.detail-btn:active{transform:scale(.96)}` is the exemplar
  of the subtle end; keep all `:active` transforms on their existing
  `transition: transform … var(--spring)` declarations (do not retime).

## Steps

1. `src/index.css:248` + the `.tab.is-active::before` rule: apply the target above.
2. `src/index.css:66`: `scale(0)` → `scale(.9)`.
3. Apply the press-scale table (9 one-value edits).

## Boundaries

- Do NOT change press-transition durations/easings, only the end scale values.
- Do NOT touch `.balance`, charts, sheets.

## Verification

- **Mechanical**: `npx tsc -b --noEmit`, `npx oxlint`, `npm run build` — clean.
- **Feel check**: switch tabs — the pill fades+scales in slightly instead of
  popping from nothing; the bell badge no longer grows from a dot; presses feel
  lighter but still tactile.
- **Done when**: `rg "scale\(0\)" src/` returns nothing.
