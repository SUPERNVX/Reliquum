---
name: Reliquum
colors:
  light:
    bg: '#F2EDE3'
    surface: '#FBF8F1'
    surface2: '#F1EBDD'
    ink: '#1B1712'
    ink-soft: '#4C453A'
    muted: '#8D8471'
    line: 'rgba(27,23,18,.10)'
    line2: 'rgba(27,23,18,.17)'
    accent: '#D9481F'
    accent-soft: 'rgba(217,72,31,.10)'
    green: '#2E6B4E'
    green-soft: 'rgba(46,107,78,.12)'
    hero: '#1B1712'
    hero-ink: '#F4EEE1'
    shadow: '0 1px 2px rgba(27,23,18,.04),0 14px 34px -16px rgba(27,23,18,.16)'
  dark:
    bg: '#141109'
    surface: '#1D1910'
    surface2: '#241E13'
    ink: '#EFE8D8'
    ink-soft: '#C7BEA9'
    muted: '#8E8570'
    line: 'rgba(239,232,216,.09)'
    line2: 'rgba(239,232,216,.17)'
    accent: '#FF6B3D'
    accent-soft: 'rgba(255,107,61,.13)'
    green: '#7CC29B'
    green-soft: 'rgba(124,194,155,.13)'
    hero: '#262015'
    hero-ink: '#F4EEE1'
    shadow: '0 1px 2px rgba(0,0,0,.3),0 18px 40px -16px rgba(0,0,0,.55)'
  categories:
    food: '#FF7A4D'
    transport: '#7FB5AB'
    shopping: '#DDB060'
    bills: '#A79D86'
    fun: '#C08AA6'
    health: '#8CC09A'
    salary: '#7CC29B'
    freelance: '#C9A26B'
    refund: '#8CC09A'
    other: '#A79D86'
  palette:
    - '#FF7A4D'
    - '#FF6B6B'
    - '#DDB060'
    - '#8CC09A'
    - '#7FB5AB'
    - '#7CC29B'
    - '#78A8D4'
    - '#9B8EC4'
    - '#C08AA6'
    - '#A79D86'
    - '#C9A26B'
    - '#8E8570'
typography:
  display:
    fontFamily: Fraunces
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 1.15
    letterSpacing: -0.01em
  title:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '600'
  body:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
  label:
    fontFamily: Inter
    fontSize: 10.5px
    fontWeight: '600'
    letterSpacing: 0.16em
    textTransform: uppercase
rounded:
  card: 22px
  pill: 999px
  chip: 14px
  icon: 14px
  sheet: 30px
  input: 12px
  button: 17px
spacing:
  page-margin: 18px
  card-gap: 14px
  card-padding: 18px
  stack-gap: 8px
easing:
  ease: 'cubic-bezier(.25,.9,.3,1)'
  spring: 'cubic-bezier(.3,1.35,.4,1)'
  sheet: 'cubic-bezier(.32,.72,0,1)'
---

## Brand & Style

Reliquum is **"a quiet ledger for loud lives"** — a warm, organic, understated expense tracker. The visual identity blends **Wabi-Sabi** (beauty in imperfection, natural warmth) with **Modern Editorial** precision. It evokes the feel of a beautifully typeset paper ledger rather than a cold financial app.

The palette is anchored in **warm earth tones** — parchment backgrounds, charcoal ink, and burnished paper surfaces. Accent colors are **terracotta orange** (action/warnings) and **sage green** (positive/income), both drawn from natural materials. The overall atmosphere is calm, tactile, and premium without being cold.

## Colors

### Light mode
| Token | Hex | Usage |
|---|---|---|
| `--bg` | `#F2EDE3` | Page background — warm parchment |
| `--surface` | `#FBF8F1` | Card background — cream |
| `--surface2` | `#F1EBDD` | Input fields, inactive pills, secondary surfaces |
| `--ink` | `#1B1712` | Primary text — deep warm charcoal |
| `--ink-soft` | `#4C453A` | Secondary text |
| `--muted` | `#8D8471` | Tertiary text, labels, placeholders |
| `--accent` | `#D9481F` | Brand terracotta — CTAs, active states, selected bars |
| `--accent-soft` | `rgba(217,72,31,.10)` | Accent backgrounds at 10% opacity |
| `--green` | `#2E6B4E` | Income positive, salary, success |
| `--green-soft` | `rgba(46,107,78,.12)` | Green backgrounds at 12% opacity |
| `--hero` | `#1B1712` | Hero card dark background |
| `--hero-ink` | `#F4EEE1` | Hero card text (always light) |
| `--line` | `rgba(27,23,18,.10)` | Subtle borders (10% alpha) |
| `--line2` | `rgba(27,23,18,.17)` | Stronger borders (17% alpha) — grab handles, selected states |

### Dark mode
| Token | Hex | Usage |
|---|---|---|
| `--bg` | `#141109` | Page background — deep warm black |
| `--surface` | `#1D1910` | Card background — dark warm brown |
| `--surface2` | `#241E13` | Secondary surfaces |
| `--ink` | `#EFE8D8` | Primary text — warm white |
| `--ink-soft` | `#C7BEA9` | Secondary text |
| `--muted` | `#8E8570` | Tertiary text |
| `--accent` | `#FF6B3D` | Brand orange (brighter in dark mode for contrast) |
| `--accent-soft` | `rgba(255,107,61,.13)` | Accent at 13% |
| `--green` | `#7CC29B` | Income green (lighter in dark mode) |
| `--green-soft` | `rgba(124,194,155,.13)` | Green at 13% |
| `--hero` | `#262015` | Hero card background — warm dark |
| `--line` | `rgba(239,232,216,.09)` | Borders (9% alpha) |
| `--line2` | `rgba(239,232,216,.17)` | Stronger borders (17% alpha) |

### Category colors
Each category has a dedicated CSS variable (`--c-food`, `--c-transport`, etc.) and a hex constant in `CATS`:
| Category | Light | Dark |
|---|---|---|
| Food & drink | `#D9481F` | `#FF7A4D` |
| Transport | `#3E6C64` | `#7FB5AB` |
| Shopping | `#B9862E` | `#DDB060` |
| Bills | `#6E6552` | `#A79D86` |
| Fun | `#7D4A5F` | `#C08AA6` |
| Health | `#4E7A54` | `#8CC09A` |
| Salary | `#2E6B4E` | `#7CC29B` |
| Freelance | `#8A6A3B` | `#C9A26B` |
| Refund | `#4E7A54` | `#8CC09A` |
| Other | `#6E6552` | `#A79D86` |

### Color palette (for user-created categories)
12 warm, earthy swatches used in the create-category form:
`#FF7A4D` `#FF6B6B` `#DDB060` `#8CC09A` `#7FB5AB` `#7CC29B` `#78A8D4` `#9B8EC4` `#C08AA6` `#A79D86` `#C9A26B` `#8E8570`

## Typography

Two families, self-hosted in `public/fonts/` (loaded via `fonts/fonts.css`):
- **Inter** (400/500/600/700) — body text, labels, buttons, tab bar, amounts
- **Fraunces** (500/600, italic) — display headlines, balance figures, card titles

### Hierarchy
| Role | Font | Weight | Size | Letter-spacing | Usage |
|---|---|---|---|---|---|
| Display | Fraunces | 600 | 26px | -0.01em | Greeting, card titles, balance |
| Display (hero) | Fraunces | 600 | 44px | -0.015em | Total balance integer |
| Display (small) | Fraunces | 600 | 21px | -0.01em | Donut center, budget values |
| Headline | Fraunces | 600 | 17.5px | -0.01em | Card headings |
| Body | Inter | 500 | 13px | — | Transaction names, details |
| Body (small) | Inter | 500 | 11.5px | — | Subtitles, metadata |
| Label | Inter | 600 | 10.5px | 0.16em | Section labels (uppercase) |
| Amount | Inter | 600 | 13.5px | -0.01em | Transaction amounts |
| Mono | Inter | 500 | 12px | 0.05em | Budget percentages, bar labels |

### Key conventions
- All currency symbols inherit the same weight as their figures
- Amounts use `font-variant-numeric: tabular-nums` for alignment
- Fraunces italic is used sparingly for the greeting emphasis word ("Good *evening*") and insight cards
- Section labels are always uppercase, 10.5px, 600 weight, 0.16em tracking

## Layout & Spacing

Mobile-first, single-column, no routing. The app renders inside a **phone frame** (408×868px max) on desktop, or fills the viewport on mobile.

### Grid
No column grid. Content is a single vertical column with 18px horizontal page margins.

### Rhythm
- **8px base unit** governs all dimensions
- **Card gap**: 14px between cards
- **Card padding**: 18px internal
- **Section gap**: 14px between cards
- **Bottom spacer**: 130px (room for fixed tab bar)

### Phone frame (desktop only)
```
.body background: #E7DFCE (light) / #0C0A06 (dark)
.phone: 408×868px, border-radius 56px, padding 11px
  ├── inset shadow for bezel depth
  ├── dynamic island: 112×29px, centered top
  ├── side buttons (volume, power) — 3px wide rects
  └── screen: border-radius 46px, overflow hidden
```
On mobile (≤520px): frame and decorative elements are hidden, app fills 100vw×100dvh.

### Background texture
A subtle fractal noise SVG overlay at 5% opacity covers the entire page, adding grain/texture. In dark mode, decorative blurred gradient orbs (`.glow-a`, `.glow-b`) add ambient warm light behind the phone.

## Elevation & Depth

Depth is communicated through **tonal layering** (surface → surface2) plus subtle shadows:

- **Cards**: `var(--shadow)` — in light mode: `0 1px 2px rgba(27,23,18,.04), 0 14px 34px -16px rgba(27,23,18,.16)`. In dark: stronger.
- **Sheet/Modal**: `0 -20px 50px rgba(27,23,18,.18)` (inverted shadow from bottom)
- **Tab bar**: `0 18px 40px -14px rgba(27,23,18,.28)`
- **FAB**: `0 14px 28px -8px` of accent at 65% opacity
- **Interactive press**: Elements scale down (92–97%) via `transform: scale()` rather than shadow changes

## Shapes

Consistently **rounded**, warm and organic:

| Element | Radius | Notes |
|---|---|---|
| Cards | 22px | Standard card corners |
| Sheet | 30px | Bottom sheet top corners |
| Screen | 46px | Phone screen corners |
| Phone | 56px | Outer phone frame |
| Pills / Segments | 999px | Fully round |
| Category chips | 14px | Rounded rectangles |
| Icon containers (tx) | 14px | Transaction list icons |
| Icon containers (row) | 50% (circle) | Activity view row icons |
| Category dots | 50% | 10px circles |
| FAB | 22px | 56×56px |
| Keypad buttons | 13px | |
| CTA button | 17px | Primary action buttons |
| Input fields | 12px | Text inputs |

## Animations

All animations use CSS `@keyframes` + cubic-bezier easing. No animation libraries.

**Asymmetric timing principle**: entrances carry the personality (springs, staggers, slower durations); exits are utilitarian — faster (~50–60% of entrance duration), with `var(--ease)` or `var(--sheet)`, no delays. Once the user is leaving, motion should get out of the way.

### Easing curves
| Name | Value | Usage |
|---|---|---|
| `--ease` | `cubic-bezier(.25,.9,.3,1)` | General transitions, card reveals, chart animations |
| `--spring` | `cubic-bezier(.3,1.35,.4,1)` | Bouncy interactions (button press, tab indicator, switch) |
| `--sheet` | `cubic-bezier(.32,.72,0,1)` | Sheet/sheet-style transitions |

### Card entrance — `riseIn`
Cards fade in and slide up with staggered delays via CSS custom property `--d`:
```css
.anim { animation: riseIn .6s var(--ease) both; animation-delay: calc(var(--d,0) * 70ms); }
@keyframes riseIn { from { opacity: 0; transform: translateY(18px); } }
```
Each card on a screen gets `--d: 0`, `--d: 1`, `--d: 2`, creating a cascading reveal.

### View switching — fade + slide
Inactive views are hidden with `opacity: 0; transform: translateY(16px)`. Active view transitions in:
```css
/* exit: quick .2s · entrance: .34s with .05s delay */
.view { transition: opacity .2s var(--ease), transform .2s var(--ease); }
.view.is-active { opacity: 1; transform: none; transition: opacity .34s var(--ease) .05s, transform .34s var(--ease) .05s; }
```

### Bar chart — `growY`
Bars grow from bottom with staggered delays per bar:
```css
.bar { animation: growY .8s var(--ease) both; animation-delay: var(--bd); }
@keyframes growY { from { transform: scaleY(0); } }
```
Each bar gets `--bd: {index} * 55ms`. Unselected bars are `ink` at 13% opacity; selected bar is `accent`.

### Donut chart — SVG stroke animation
Donut segments animate via `stroke-dasharray` transition with staggered delays:
```css
.donut circle { transition: stroke-dasharray .95s var(--ease); }
```
Each circle gets `transition-delay: {i * 90 + 120}ms`. The legend progress bars animate width with `transition: width .9s var(--ease)` and `transition-delay: {i * 70 + 200}ms`.

### Budget bars — grow with stagger
Same `growY` pattern as bar chart, with `transition: width .9s var(--ease)` on the fill element. Stagger: `delay = index * 70 + 150ms`.

### Bottom sheet — spring slide
Sheets spring up on open and leave quickly on close (drawer curve, no bounce):
```css
.sheet { transform: translateY(105%); transition: transform .22s var(--sheet); }
.sheet.open { transform: translateY(0); transition: transform .45s var(--spring); }
```

### Scrim
```css
.scrim { opacity: 0; transition: opacity .2s var(--ease); backdrop-filter: blur(2px); }
.scrim.open { opacity: 1; }
```

### Grab handle — scale reveal
```css
.grab { opacity: 0; transform: scaleX(.5); transition: opacity .3s ease-out .02s, transform .3s var(--spring) .02s; }
.sheet.open .grab { opacity: 1; transform: scaleX(1); }
```

### Detail sheet — staggered content reveal
Each section inside the detail modal reveals on open with increasing delays, and all fade out together (fast, no delay) on close:
```css
/* entrance (on .sheet.open): .3s var(--ease) with delays .0s/.06s/.12s/.18s/.22s */
/* exit (base rule): .12s var(--ease), no delay */
.detail-head   { transition: opacity .12s var(--ease), transform .12s var(--ease); }
.sheet.open .detail-amt { transition-delay: .06s; }
```
Each starts at `opacity: 0; transform: translateY(10px)` and settles to `opacity: 1; transform: none`.

### Tab bar — entrance
```css
.tabbar { animation: tabIn .7s var(--ease) .2s both; }
@keyframes tabIn { from { opacity: 0; transform: translateY(24px); } }
```

### Tab indicator — spring scale
Active tab background is a pseudo-element that scales from 0 to 1 with spring easing:
```css
.tab::before { transform: translateX(-50%) scale(0); transition: transform .4s var(--spring); }
.tab.is-active::before { transform: translateX(-50%) scale(1); }
```

### FAB — rotate on press
```css
.fab { transition: transform .25s var(--spring); }
.fab:active { transform: scale(.88); }
.fab:active svg { transform: rotate(90deg); transition: transform .35s var(--spring); }
```

### Switch toggle
```css
.switch { transition: background .3s var(--ease); }
.switch::after { transition: transform .35s var(--spring), background .3s; }
.switch[aria-checked="true"]::after { transform: translateX(17px); }
```

### Segmented control thumb
```css
.seg-thumb { transition: transform .4s var(--spring); transform: translateX(calc(var(--i) * 100%)); }
```

### Pop (onboarding check & bell)
```css
.onboard-check, .onboard-bell-icon { animation: pop .5s var(--spring) both; }
@keyframes pop { 40% { transform: scale(1.025); } }
```

### Balance swap
The hero balance re-enters with a quick fade-up whenever the displayed value changes (currency switch, privacy toggle, new transaction):
```css
.balance { animation: balIn .28s var(--ease); }
@keyframes balIn { from { opacity: 0; transform: translateY(5px); } }
```
Triggered by keying the balance block on its formatted value (`key={balIntFmt}`).

### New transaction flash
```css
.tx.is-new { animation: txNew .5s var(--ease), txFlash 1.8s var(--ease); }
@keyframes txNew { from { opacity: 0; transform: translateY(-10px); } }
@keyframes txFlash { from { background: var(--accent-soft); } to { background: transparent; } }
```

### Activity row stagger
```css
.tx-row { animation: txRowIn .4s var(--ease) both; }
@keyframes txRowIn { from { opacity: 0; transform: translateY(8px); } }
```
Applied via inline `animation-delay` based on row index.

### Toast
```css
.toast { opacity: 0; transform: translate(-50%, 12px); transition: opacity .18s var(--ease), transform .18s var(--ease); }
.toast.show { opacity: 1; transform: translate(-50%, 0); transition: opacity .3s var(--ease), transform .3s var(--ease); }
```
Entrance .3s, exit .18s — retriggers are interruptible (transitions, not keyframes).

### Onboarding — slide between steps
Steps slide in/out horizontally using keyframe pairs:
```css
@keyframes obSlideIn { from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: none; } }
@keyframes obSlideOut { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateX(-40px); } }
```

### Caret blink
```css
.caret { animation: blink 1.1s steps(2) infinite; }
@keyframes blink { 50% { opacity: 0; } }
```

### Reduced motion
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
```

## Components

### Hero card
Dark background (`--hero`) with text `--hero-ink`. Contains:
- Section label ("TOTAL BALANCE") in muted hero-ink
- Privacy toggle (eye icon in circular glass button)
- Balance display: currency symbol (24px, 600), integer (44px, 600), cents (21px, 500, muted)
- "Across 2 accounts" note
- Income/Spent pills in a 2-column grid — each with colored icon circle, amount, and "Income · July" label

Hero has a subtle diagonal gradient sheen overlay at 6% white.

### Cards
```css
.card { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 18px; box-shadow: var(--shadow); margin-bottom: 14px; }
```
Card header: flex row with label (uppercase, muted) + title (Fraunces 17.5px) on left, action (link, segmented control) on right.

### Segmented control
Pill-shaped toggle with animated sliding thumb:
- Container: `--surface2` bg, `--line` border, 999px radius, 3px padding
- Buttons: 600 weight, 12px, muted color, 250ms color transition
- Active button: `--ink` color
- Thumb: `--surface` bg, `--line` border, 1px shadow, slides via `translateX` with spring easing

### Tab bar
Fixed bottom, 5-column grid: `[Home] [Insights] [FAB] [Activity] [Profile]`
- Height: 66px, 26px border-radius
- `--surface` bg with 1px `--line` border
- Tab labels: 9.5px, 600, uppercase tracking
- Active tab: ink color + scaled background pseudo-element
- Central FAB: 56×56px, 22px radius, accent bg, icon rotates 90° on press

### Transaction item (home)
Grid: `[42px icon] [1fr name+subtitle] [auto amount]`
- Icon: 42px, 14px radius, category color at 13% bg
- Name: Inter 600 13.5px
- Subtitle: Inter 500 11.5px, muted
- Amount: Inter 600 13.5px, green if income
- Tap: `background: color-mix(in srgb, var(--ink) 4%, transparent)`
- New tx: fade-in from top + accent-soft flash

### Transaction row (activity)
Grid: `[44px circle icon] [1fr name+subtitle] [auto amount]`
- Icon: 44px circle, category color at 12% bg
- Name: Inter 500 14px
- Subtitle: Inter 500 12px, muted
- Staggered entrance animation (40ms delay per item, max 8)

### Bar chart
Canvas-like CSS implementation (no library):
- Height: 158px
- Bars: `max-width: 25px`, 7px/3px asymmetric top/bottom radius
- Unselected: `ink` at 13%, selected: `accent`
- Labels below: Inter 600 10px
- Tooltip: dark bg, 11.5px, 8px radius, appears above selected bar with arrow
- Touch to select; tap again to deselect

### Monthly chart (grouped bars)
Same pattern as bar chart but with paired income (green) + expense (accent) bars:
- `max-width: 14px` per bar, 4px gap between pair
- Legend: green dot "Income" + accent dot "Expenses"
- Tooltip shows both values stacked vertically

### Donut chart
SVG `circle` with `stroke-dasharray` animation:
- 148×148px container, `r=78`, `strokeWidth=22`
- Center text: total (Fraunces 21px) + "SPENT" label (Inter 9.5px, uppercase, tracked)
- Right legend: color dot → label → amount, with 4px animated progress bar below each

### Bottom sheet
Slides up from bottom, 30px top radius, grab handle:
1. Grab handle (44×5dp, `line2` color)
2. "New entry" header + close icon button
3. Segmented control (Expense/Income)
4. Amount display: currency symbol + value (42px) + blinking caret
5. Category chips: 3 per row, 14px radius, icon + label, selected state with `ink` outline
6. Keypad: 4 rows × 3 columns, 47px height, 13px radius
7. CTA: full-width, 17px radius, ink bg (expense) or green bg (income)

Drag-to-close: pointer events with 0.3x rubber-band resistance upward. Close threshold: 90px (new-entry sheet) / 120px (detail sheet).

### Transaction detail sheet
Same slide-up + grab handle pattern. Contains:
1. Category label (uppercase, colored, 11px)
2. Transaction name (Fraunces 24px)
3. Day + time subtitle
4. Close button (36px circle, white at 6% bg)
5. Amount (Fraunces 48px, green if income)
6. Detail table (Name, Date, Time) — 1px line borders, editable in place via the pencil button (name, date, time, amount)
7. Category picker (pill chips with color dot + label; long-press a custom chip to edit it)
8. Category editor modal: name input + color palette + icon grid + save/delete
9. Action buttons: Close (surface2) / Revert (accent, two-tap confirm — performs a hard delete) / Delete (red at 10%)

Content sections reveal with staggered opacity+translateY transitions.

### Toast
Pill-shaped notification, centered horizontally, 96px from bottom:
```css
.toast { background: var(--ink); color: var(--bg); font: 600 12.5px 'Inter'; border-radius: 999px; }
```
Fades in with slight upward slide (.3s), auto-dismisses and leaves in .18s.

### Permission banner
Slim banner below the app bar (Android only) nudging the user to grant notification access. Surface background, 14px bottom corners, accent "Grant" button, dismissible. Animates in via max-height + opacity; auto-hides once permission is granted.

### Modals (export / import / confirm)
Centered `.confirm-card` dialog over a strong blurred scrim (`scrim-strong`):
- **Export**: 5-option segmented period picker (day/week/month/year/all) + date input + live preview + primary CTA
- **Import**: file picker + row summary (new / duplicates / invalid) + primary CTA
- **Confirm** (reset all data): title, message, cancel/danger button pair

Scrim taps inside a 400ms grace window after opening are swallowed (so a long-press release doesn't close what just opened).

### Input fields
```css
.cat-input { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.cat-input:focus { border-color: var(--accent); }
```

### Buttons
- **CTA**: Full-width, 15px padding, 17px radius, `--ink` bg (or `--green` for income), 600 15px
- **Detail buttons**: Pill-shaped, `--surface2` bg, 13px radius
- **Icon buttons**: 40px circle, `--surface` bg, `--line` border
- All buttons: scale down on `:active` (0.88–0.97)

### Noise overlay
A full-viewport SVG fractal noise filter at 5% opacity adds paper-like grain to the entire UI. This is the signature texture that gives Tally its warm, analog feel.

## State Management

All state lives in a single Zustand-like store (`useStore` hook). Key patterns:
- Single `StoreState` interface with all state fields
- Single `StoreActions` interface with all action functions
- Components receive `{ state, actions }` props
- No routing — view switching via `state.view: 'home' | 'insights' | 'activity' | 'profile'`
- User data persisted in `localStorage` under `reliquum-*` keys (theme, user cats, profile, display/native currency, exchange rates, install time)
- Theme applied via `data-theme="dark"` on `<html>`, with inline script in `index.html` for flash-free load

## Currency

All amounts stored as USD. Display conversion: `usd * rate`. Supported:
- `BRL` — `R$` — rate 4.97
- `USD` — `$` — rate 1.0
- `EUR` — `€` — rate 0.92

Formatting: `Intl.NumberFormat` style via custom `fmt()` — e.g. `$1,234.56`.

## Responsive behavior

- **Desktop**: Phone frame centered on page, 408×868px, with decorative background
- **Mobile (≤520px)**: Full viewport, no frame, no island, safe-area padding, scroll content behind tab bar
- Scroll containers: `overscroll-behavior: contain`, hidden scrollbar
- Touch: `-webkit-tap-highlight-color: transparent` on all elements, `touch-action: manipulation` on buttons
