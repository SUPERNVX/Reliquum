import { useState, useLayoutEffect, type DependencyList } from 'react';

/**
 * Reveal-on-change trigger for CSS transitions.
 *
 * Returns `false` while the "zero" state is being painted and flips to
 * `true` after a double requestAnimationFrame, guaranteeing one painted
 * frame at zero so CSS transitions (width, stroke-dasharray…) animate to
 * their final values. When `deps` change the flag resets to `false` in a
 * layout effect (before paint, so there is no flash of the new final
 * values) and the reveal replays.
 *
 * This replaces the hand-rolled imperative double-rAF pattern that used
 * to live inside DonutChart and BudgetBar.
 */
export function useReveal(deps: DependencyList): boolean {
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    setShown(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return shown;
}
