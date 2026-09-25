import { useRef, useCallback } from 'react';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE_PX = 12;

/**
 * Long-press handler for category chips (touch + mouse).
 * - Fires onLongPress after 500ms of (near-)stationary press.
 *   Small finger jitter is tolerated (12px); real moves cancel.
 * - The tap that ends a long-press is swallowed so it doesn't
 *   trigger onClick underneath a just-opened modal (the click would
 *   land on the modal scrim and instantly close it again).
 * - Right-click on desktop opens instantly (native menu suppressed).
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swallowed = useRef(false);
  const cbRef = useRef(onLongPress);
  cbRef.current = onLongPress;

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
  }, []);

  const fire = useCallback(() => {
    timer.current = null;
    swallowed.current = true;
    try { navigator.vibrate?.(15); } catch { /* noop */ }
    cbRef.current();
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    swallowed.current = false;
    clear();
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(fire, LONG_PRESS_MS);
  }, [clear, fire]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!timer.current || !start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (dx * dx + dy * dy > MOVE_TOLERANCE_PX * MOVE_TOLERANCE_PX) {
      clear();
    }
  }, [clear]);

  const onPointerUp = useCallback(() => {
    clear();
  }, [clear]);

  const onPointerCancel = useCallback(() => {
    clear();
  }, [clear]);

  const onContextMenu = useCallback((e: React.MouseEvent) => {
    // Right-click on desktop = instant edit, suppress native menu
    e.preventDefault();
    clear();
    fire();
  }, [clear, fire]);

  /**
   * Wrap a button's onClick: returns true when the click must be
   * swallowed because it ends a long-press.
   */
  const consumeSwallow = useCallback((): boolean => {
    if (swallowed.current) {
      swallowed.current = false;
      return true;
    }
    return false;
  }, []);

  return { onPointerDown, onPointerMove, onPointerUp, onPointerLeave: onPointerUp, onPointerCancel, onContextMenu, consumeSwallow };
}
