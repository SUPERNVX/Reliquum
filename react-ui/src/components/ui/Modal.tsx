import { useEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  children?: ReactNode;
}

/** Ignore scrim taps that land right after opening (long-press release). */
const OPEN_GRACE_MS = 400;

/**
 * Centered modal dialog rendered at .screen level (covers AppBar,
 * views and TabBar). Same visual language as .confirm-card, with a
 * stronger background blur + dim so the whole screen recedes.
 */
export function Modal({ open, onClose, title, message, children }: ModalProps) {
  const openedAt = useRef(0);

  useEffect(() => {
    if (open) openedAt.current = Date.now();
  }, [open ]);

  const handleScrim = () => {
    // A long-press opens the modal while the finger is still down;
    // the ensuing click would land on this scrim and instantly close
    // what just opened. Swallow clicks inside the grace window.
    if (Date.now() - openedAt.current < OPEN_GRACE_MS) return;
    onClose();
  };

  return (
    <>
      <div className={`scrim scrim-strong${open ? ' open' : ''}`} onClick={handleScrim} />
      <div className={`confirm-card${open ? ' open' : ''}`}>
        <p className="confirm-title">{title}</p>
        {message && <p className="confirm-msg">{message}</p>}
        {children}
      </div>
    </>
  );
}
