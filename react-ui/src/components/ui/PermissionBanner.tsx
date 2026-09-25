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
    <div className={`perm-wrap${visible ? ' open' : ''}`}>
      <div className="perm-card">
        <div className="perm-ic">
          <Icon name="i-bell" size={18} />
        </div>
        <div className="perm-main">
          <b className="perm-title">Enable notification access</b>
          <span className="perm-sub">
            Reliquum needs access to detect Samsung Pay payments
          </span>
        </div>
        <div className="perm-actions">
          <button
            className="perm-dismiss"
            onClick={() => {
              setDismissed(true);
              onDismiss();
            }}
            aria-label="Dismiss"
          >
            ✕
          </button>
          <button className="perm-grant" onClick={onOpenSettings}>
            Grant
          </button>
        </div>
      </div>
    </div>
  );
}
