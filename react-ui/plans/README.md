# Animation improvement plans (Rodada 2)

Audit source: `improve-animations` skill (report delivered 2026-09-25, all findings approved).
Commit base: `eb37375`.

| # | Title | Severity | Status |
|---|---|---|---|
| 001 | Fast, asymmetric exits | HIGH | DONE |
| 002 | No `scale(0)`, softer press scales | MEDIUM | DONE |
| 003 | Layout-property animations & `transition: all` | MEDIUM | DONE |
| 004 | Reduced motion keeps feedback | MEDIUM | DONE |
| 005 | Velocity-based drag dismissal | MEDIUM | DONE |
| 006 | Missed opportunities: chart tween, balance swap, focus border | LOW | DONE |

## Execution order

1. **001** — highest leverage (every close path); touches `index.css` + `OnboardingView.tsx`.
2. **002** — `index.css` only; independent of 001 but same file, so run right after to avoid conflicts.
3. **003** — `index.css` + chart components (001/002 first keeps the CSS diffs clean).
4. **004** — `index.css` block; must land after 001 (it overrides all transitions).
5. **005** — gesture JS in the two sheet components; independent.
6. **006** — additive polish; last.

## Dependencies

- 004 depends on 001 being merged (its `transition: … !important` list assumes the
  new asymmetric transition set).
- 002 and 003 both edit `src/index.css` near 001's rules — sequential execution recommended.
- 005 and 006 are independent of everything else.

## Notes

- All plans preserve the app's motion style (springs on entrances/interactions);
  only exits and periphery change.
- DESIGN.md animation snippets were synced as part of the execution (asymmetric
  exits documented).
- **Feel-check note**: the mechanical checks (tsc/oxlint/build) passed; the
  feel-checks (slow-motion review on a real device) are pending human eyes.
