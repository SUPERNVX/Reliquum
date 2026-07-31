import { useMemo } from 'react';
import type { StoreActions } from '../../hooks/useStore';

interface AppBarProps {
  userName: string;
  onBell: StoreActions['toast'];
  onAvatar: () => void;
  hasNotif: boolean;
}

export function AppBar({ userName, onBell, onAvatar, hasNotif }: AppBarProps) {
  const { greeting, dateStr } = useMemo(() => {
    const h = new Date().getHours();
    const g = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const d = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return { greeting: g, dateStr: d };
  }, []);

  const initial = userName?.charAt(0)?.toUpperCase() || '?';

  return (
    <header className="appbar">
      <div>
        <p className="kicker">{dateStr}</p>
        <h1 className="greet">{greeting}, <em>{userName}</em></h1>
      </div>
      <div className="appbar-actions">
        <button className="icon-btn" aria-label="Notifications" onClick={() => onBell(hasNotif ? 'You\u2019re all caught up' : 'Notifications muted')}>
          <svg className="ic"><use href="#i-bell"/></svg>
          <span className={`badge${hasNotif ? '' : ' off'}`}></span>
        </button>
        <button className="avatar" aria-label="Profile" onClick={onAvatar}>{initial}</button>
      </div>
    </header>
  );
}
