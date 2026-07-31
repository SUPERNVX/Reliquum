import type { ViewName } from '../../types';
import type { StoreActions } from '../../hooks/useStore';

interface TabBarProps {
  active: ViewName;
  onTab: StoreActions['setView'];
  onFab: StoreActions['openSheet'];
}

const tabs: { key: ViewName; icon: string; label: string }[] = [
  { key: 'home', icon: 'i-home', label: 'Home' },
  { key: 'insights', icon: 'i-chart', label: 'Insights' },
  { key: 'activity', icon: 'i-wallet', label: 'Activity' },
  { key: 'profile', icon: 'i-user', label: 'Profile' },
];

export function TabBar({ active, onTab, onFab }: TabBarProps) {
  return (
    <nav className="tabbar">
      {tabs.slice(0, 2).map(t => (
        <button key={t.key} className={`tab${active === t.key ? ' is-active' : ''}`} onClick={() => onTab(t.key)}>
          <svg className="ic" style={{ width: 22, height: 22 }}><use href={`#${t.icon}`}/></svg>
          <span>{t.label}</span>
        </button>
      ))}
      <button className="fab" aria-label="Add entry" onClick={onFab}>
        <svg className="ic" style={{ width: 24, height: 24 }}><use href="#i-plus"/></svg>
      </button>
      {tabs.slice(2).map(t => (
        <button key={t.key} className={`tab${active === t.key ? ' is-active' : ''}`} onClick={() => onTab(t.key)}>
          <svg className="ic" style={{ width: 22, height: 22 }}><use href={`#${t.icon}`}/></svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
