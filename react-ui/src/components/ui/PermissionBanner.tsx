import { useState, useEffect } from 'react';
import { Icon } from './Icon';

interface PermissionBannerProps {
  bridgeAvailable: boolean;
  notificationGranted: boolean;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

/**
 * Banner shown at the bottom of the app (above TabBar) when
 * the Android notification listener permission is not yet granted.
 *
 * Auto-hides once permission is granted, or when user dismisses it.
 */
export function PermissionBanner({
  bridgeAvailable,
  notificationGranted,
  onOpenSettings,
  onDismiss,
}: PermissionBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const [visible, setVisible] = useState(false);

  // Animate in after mount
  useEffect(() => {
    if (!bridgeAvailable || notificationGranted || dismissed) {
      setVisible(false);
      return;
    }
    const t = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(t);
  }, [bridgeAvailable, notificationGranted, dismissed]);

  // Re-show if permission was revoked later
  useEffect(() => {
    if (notificationGranted) {
      setDismissed(false);
      setVisible(false);
    }
  }, [notificationGranted]);

  if (!bridgeAvailable || notificationGranted || dismissed) return null;

  return (
    <div
      style={{
        maxHeight: visible ? 80 : 0,
        opacity: visible ? 1 : 0,
        overflow: 'hidden',
        transition: 'max-height 0.4s cubic-bezier(.34,1.4,.64,1), opacity 0.3s ease',
        pointerEvents: visible ? 'auto' : 'none',
        padding: '0 10px',
      }}
    >
      <div
        style={{
          background: 'var(--card)',
          borderRadius: '0 0 14px 14px',
          padding: '12px 14px',
          border: '1px solid var(--border)',
          borderTop: 'none',
          boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div
          style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'var(--accent-dim)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon name="i-bell" size={18} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b style={{ fontSize: 13, display: 'block' }}>Enable notification access</b>
          <span style={{ fontSize: 11.5, color: 'var(--muted)', display: 'block', marginTop: 1 }}>
            Reliquum needs access to detect Samsung Pay payments
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            onClick={() => {
              setDismissed(true);
              onDismiss();
            }}
            style={{
              background: 'transparent', border: 'none',
              color: 'var(--muted)', fontSize: 20, cursor: 'pointer',
              width: 32, height: 32, display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              borderRadius: 8,
            }}
            aria-label="Dismiss"
          >
            ✕
          </button>
          <button
            onClick={onOpenSettings}
            style={{
              background: 'var(--accent)', border: 'none',
              color: '#000', fontWeight: 700, fontSize: 12,
              padding: '7px 14px', borderRadius: 8, cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Grant
          </button>
        </div>
      </div>
    </div>
  );
}
