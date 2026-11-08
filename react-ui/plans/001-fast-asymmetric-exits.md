# 001 — Fast, asymmetric exits

- **Status**: TODO
- **Commit**: eb37375
- **Severity**: HIGH
- **Category**: Easing & duration / Purpose & frequency
- **Estimated scope**: 2 files (`src/index.css`, `src/pages/OnboardingView.tsx`), ~18 rules

## Problem

Every closing animation is as slow — or slower — than its opening. The user is
already leaving the component, so exits must be quick and unremarkable. Worst
offenders (all in `src/index.css`):

- `:261` `.sheet{…transition:transform .45s var(--spring),visibility 0s .45s…}`
  — sheets close with a **bouncy spring** over 450ms.
- `:70` `.view{…transition:opacity .34s var(--ease),transform .34s var(--ease)}`
  — tab switch is symmetric: the outgoing view lingers 340ms (high-frequency action).
- `:338` `.confirm-card{…transition:opacity .25s ease-out,transform .3s var(--spring),visibility 0s .3s…}`
  — modals close with spring.
- `:287` `.toast{…transition:opacity .35s var(--ease),transform .35s var(--ease)}`
  — toast exit 350ms.
- `:128,135,139,145,154` `.detail-head/.detail-amt/.detail-rows/.detail-actions/.detail-section`
  — each declares TWO transitions per property (exit `.15s ease-in` **with delays
  up to .12s**), so closing hesitates. `ease-in` on UI is always wrong (starts slow).
- `:264` `.grab{…opacity .15s ease-in .15s,transform .15s ease-in .15s…}` — same.
- `:312` `.onboard-step--out{animation:obSlideOut .3s ease-in both}` + a 320ms
  gate timer in `OnboardingView.tsx` (`goNext`).
- `:258` `.scrim{…transition:opacity .25s ease-out…}`.
- `:178` `.tx.is-new{animation:txNew .5s var(--ease),txFlash 1.8s var(--ease)}`
  — flash lingers 1.8s.

## Target

Rule: **entrances keep their current character (spring, stagger); exits use the
strong ease-out token `var(--ease)` at ~50–60% of entrance duration, no delays.**
Reuse the unused drawer token `--sheet` (`src/index.css:20`,
`cubic-bezier(.32,.72,0,1)`) for the sheet slide-out.

```css
/* src/index.css:70-71 — target */
.view{position:absolute;inset:0;opacity:0;transform:translateY(16px);pointer-events:none;transition:opacity .2s var(--ease),transform .2s var(--ease)}
.view.is-active{opacity:1;transform:none;pointer-events:auto;transition:opacity .34s var(--ease) .05s,transform .34s var(--ease) .05s}

/* src/index.css:261 — target (exit state rule; :263 .sheet.open stays .45s var(--spring)) */
.sheet{…transition:transform .22s var(--sheet),visibility 0s .22s;…}

/* src/index.css:128-129 — pattern for all five detail sections (exit on base, entrance on .open) */
.detail-head{…;opacity:0;transform:translateY(10px);transition:opacity .12s var(--ease),transform .12s var(--ease)}
.sheet.open .detail-head{opacity:1;transform:translateY(0);transition:opacity .3s var(--ease),transform .3s var(--ease)}
/* entrance delays preserved on .open rules: amt .06s, rows .12s, actions .18s, section .22s */

/* src/index.css:264,266 — grab handle, same split */
.grab{…;transition:opacity .12s var(--ease),transform .12s var(--ease)}
.sheet.open .grab{opacity:1;transform:scaleX(1);transition:opacity .3s var(--ease) .02s,transform .3s var(--spring) .02s}

/* src/index.css:338 — modal exit (keep spring entrance on .confirm-card.open) */
.confirm-card{…;transition:opacity .18s var(--ease),transform .18s var(--ease),visibility 0s .18s;…}

/* src/index.css:287-288 — toast */
.toast{…;transition:opacity .18s var(--ease),transform .18s var(--ease)}
.toast.show{opacity:1;transform:translate(-50%,0);transition:opacity .3s var(--ease),transform .3s var(--ease)}

/* src/index.css:258 */ .scrim{…transition:opacity .2s var(--ease);…}
/* src/index.css:312 */ .onboard-step--out{animation:obSlideOut .2s var(--ease) both}
/* src/index.css:178 */ .tx.is-new{animation:txNew .5s var(--ease),txFlash 1s var(--ease)}
```

`OnboardingView.tsx` (`goNext`, the `setTimeout(…, 320)` gate): → `220`.

## Repo conventions to follow

- Easing tokens: `--ease`, `--spring`, `--sheet` at `src/index.css:18-20`. Never
  type a raw cubic-bezier or bare `ease-in`; replace raw `ease-out` with `var(--ease)`.
- Asymmetric open/close split is already used by `.sheet` (open transition on
  `.sheet.open`, close transition on `.sheet`) — imitate that pattern.

## Steps

1. `src/index.css`: rewrite the `transition` on `.view` (exit `.2s`) and move the
   entrance `.34s var(--ease) .05s` onto `.view.is-active`.
2. `src/index.css` `.sheet`: exit transition → `transform .22s var(--sheet),visibility 0s .22s`.
3. `src/index.css`: for `.detail-head`, `.detail-amt`, `.detail-rows`,
   `.detail-actions`, `.detail-section`, `.grab` — set base (exit) transition to
   `opacity .12s var(--ease), transform .12s var(--ease)` and append the entrance
   transition (`.3s var(--ease)` + original delay; grab keeps `transform .3s var(--spring)`)
   to the matching `.sheet.open .X` rule.
4. `src/index.css`: `.confirm-card` exit → `.18s var(--ease)` (keep spring on
   `.confirm-card.open`); `.toast` split as above; `.scrim` → `.2s var(--ease)`.
5. `src/index.css`: `obSlideOut` `.2s var(--ease)`; `txFlash` `1.8s` → `1s`.
6. `src/pages/OnboardingView.tsx`: `goNext` timer `320` → `220`.

## Boundaries

- Do NOT change any entrance duration/easing (springs, staggers, `riseIn`, `growY`).
- Do NOT touch components other than `OnboardingView.tsx`.
- Do NOT add dependencies.

## Verification

- **Mechanical**: `npx tsc -b --noEmit`, `npx oxlint`, `npm run build` — all clean.
- **Feel check**:
  - Open/close the new-entry sheet: open still springs up (.45s), close now
    slides down in ~.22s without bounce.
  - Spam tab switches: old view is gone almost immediately, new view still eases in.
  - Close the transaction detail: content fades out together (no staggered lag) and
    the sheet leaves fast.
  - Toast auto-dismiss leaves in ~.18s.
  - DevTools Animations panel at 10%: exits visibly shorter than entrances.
- **Done when**: every close path is ≤ .22s and no exit uses `ease-in` or a delay.
