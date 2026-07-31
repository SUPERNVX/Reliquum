import { useEffect, useState } from 'react';
import type { StoreState, StoreActions } from '../hooks/useStore';
import { SYM, RATES, saveRates } from '../data/mockData';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Icon } from '../components/ui/Icon';
import { bridgeAvailable } from '../hooks/bridge';

const NOW = new Date();
const MONTH_NAME = NOW.toLocaleString('en-US', { month: 'long' });
const MONTH_SHORT = NOW.toLocaleString('en-US', { month: 'short' }).toLowerCase();
const YEAR = NOW.getFullYear();

interface ProfileViewProps {
  state: StoreState;
  actions: StoreActions;
}

export function ProfileView({ state, actions }: ProfileViewProps) {
  const name = state.userProfile?.name || 'User';
  const initial = name.charAt(0).toUpperCase();
  const [editRates, setEditRates] = useState(false);
  const [eurRate, setEurRate] = useState(String(RATES.EUR));
  const [brlRate, setBrlRate] = useState(String(RATES.BRL));
  const [resetOpen, setResetOpen] = useState(false);

  // Refresh permission whenever ProfileView mounts (tab switch)
  // App.tsx already handles visibilitychange globally
  useEffect(() => {
    if (bridgeAvailable()) {
      actions.refreshNotificationPermission();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveRates = () => {
    const eur = parseFloat(eurRate);
    const brl = parseFloat(brlRate);
    if (isNaN(eur) || isNaN(brl) || eur <= 0 || brl <= 0) {
      actions.toast('Invalid rate values');
      return;
    }
    saveRates({ USD: 1, EUR: eur, BRL: brl });
    // Reload page to apply new rates
    window.location.reload();
  };

  return (
    <div className="scroll">
      <div className="profile-head anim" style={{ '--d': 0 } as React.CSSProperties}>
        <button className="avatar" aria-label="Avatar">{initial}</button>
        <div>
          <b>{name}</b>
        </div>
      </div>

      <div className="card anim" style={{ '--d': 1 } as React.CSSProperties}>
        <div className="card-head">
          <div>
            <span className="label">Preferences</span>
            <h3>Make it yours</h3>
          </div>
        </div>
        <div className="set-row">
          <span className="set-ic"><Icon name="i-moon" size={18} /></span>
          <b>Dark appearance</b>
          <button className="switch" role="switch" aria-checked={state.theme === 'dark'} aria-label="Dark appearance" onClick={() => actions.setTheme(state.theme === 'dark' ? 'light' : 'dark')} />
        </div>
        <div className="set-row">
          <span className="set-ic"><Icon name="i-bell" size={18} /></span>
          <b>Notifications</b>
          <button className="switch" role="switch" aria-checked={state.notif} aria-label="Notifications" onClick={actions.toggleNotif} />
        </div>
        <div className="set-row">
          <span className="set-ic"><Icon name="i-coin" size={18} /></span>
          <b>Currency</b>
          <SegmentedControl
            options={[
              { key: 'USD', label: '$' },
              { key: 'EUR', label: '€' },
              { key: 'BRL', label: 'R$' },
            ]}
            value={state.currency}
            onChange={(k) => {
              actions.setCurrency(k as 'USD' | 'EUR' | 'BRL');
              actions.toast(`Currency · ${k} (${SYM[k as keyof typeof SYM]})`);
            }}
          />
        </div>

        {/* Exchange Rates */}
        <div className="set-row" style={{ borderBottom: 'none' }}>
          <span className="set-ic"><Icon name="i-coin" size={18} /></span>
          <div style={{ flex: 1 }}>
            <b style={{ display: 'block' }}>Exchange rates</b>
            <span style={{ fontSize: 11.5, color: 'var(--muted)', display: 'block', marginTop: 2 }}>
              {editRates ? 'Set rates relative to USD' : `1 USD = €${RATES.EUR} / R$${RATES.BRL}`}
            </span>
          </div>
          <button
            style={{
              background: 'none', border: 'none', color: 'var(--accent)',
              font: '600 12.5px Inter', cursor: 'pointer', padding: '6px 10px',
              whiteSpace: 'nowrap'
            }}
            onClick={() => setEditRates(!editRates)}
          >
            {editRates ? 'Cancel' : 'Edit'}
          </button>
        </div>

        {editRates && (
          <div style={{ padding: '0 2px 12px' }}>
            <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <label style={{ font: '500 11px Inter', color: 'var(--muted)', display: 'block', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '.1em' }}>
                  EUR (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={eurRate}
                  onChange={e => setEurRate(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 12px', borderRadius: 10,
                    border: '1px solid var(--line)', background: 'var(--surface2)',
                    font: '500 13px Inter', color: 'var(--ink)', outline: 'none'
                  }}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ font: '500 11px Inter', color: 'var(--muted)', display: 'block', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '.1em' }}>
                  BRL (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={brlRate}
                  onChange={e => setBrlRate(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 12px', borderRadius: 10,
                    border: '1px solid var(--line)', background: 'var(--surface2)',
                    font: '500 13px Inter', color: 'var(--ink)', outline: 'none'
                  }}
                />
              </div>
            </div>
            <button
              className="cta"
              onClick={handleSaveRates}
              style={{ padding: '12px', fontSize: 13 }}
            >
              Save rates
            </button>
          </div>
        )}
      </div>

      {/* ── Monitoring card (Android bridge) ──────────────────── */}
      {state.bridgeAvailable && (
        <div className="card anim" style={{ '--d': 2 } as React.CSSProperties}>
          <div className="card-head">
            <div>
              <span className="label">Monitoring</span>
              <h3>Samsung Pay sync</h3>
            </div>
          </div>

          {/* Monitoring toggle */}
          <div className="set-row">
            <span className="set-ic"><Icon name="i-spark" size={18} /></span>
            <div style={{ flex: 1 }}>
              <b style={{ display: 'block' }}>Auto-detect payments</b>
              <span style={{ fontSize: 11.5, color: 'var(--muted)', display: 'block', marginTop: 2 }}>
                {state.monitoring
                  ? 'Monitoring Samsung Pay notifications'
                  : 'Detect & record payments automatically'}
              </span>
            </div>
            <button
              className="switch"
              role="switch"
              aria-checked={state.monitoring}
              aria-label="Monitoring"
              onClick={actions.toggleMonitoring}
            />
          </div>

          {/* Notification permission — always shows, always opens settings */}
          <div className="set-row">
            <span className="set-ic"><Icon name="i-bell" size={18} /></span>
            <div style={{ flex: 1 }}>
              <b style={{ display: 'block' }}>Notification access</b>
              <span style={{ fontSize: 11.5, color: 'var(--muted)', display: 'block', marginTop: 2 }}>
                {state.notificationGranted
                  ? 'Permission granted ✓'
                  : 'Required for auto-detection'}
              </span>
            </div>
            <button
              style={{
                background: 'none', border: 'none', color: 'var(--accent)',
                font: '600 12.5px Inter', cursor: 'pointer', padding: '6px 10px',
                whiteSpace: 'nowrap'
              }}
              onClick={actions.openNotificationSettings}
            >
              {state.notificationGranted ? 'Settings' : 'Grant'}
            </button>
          </div>

          {/* Refresh permission status */}
          <button
            className="row-btn"
            onClick={actions.refreshNotificationPermission}
            style={{ marginTop: 4 }}
          >
            <span className="set-ic"><Icon name="i-moon" size={16} /></span>
            <b>Refresh permission status</b>
            <svg className="ic chev" style={{ width: 17, height: 17 }}><use href="#i-chev" /></svg>
          </button>
        </div>
      )}

      {/* ── Data card ─────────────────────────────────────────── */}
      <div className="card anim" style={{ '--d': state.bridgeAvailable ? 3 : 2 } as React.CSSProperties}>
        <div className="card-head">
          <div>
            <span className="label">Data</span>
            <h3>Your records</h3>
          </div>
        </div>
        <button className="row-btn" onClick={() => {
          const rows = [['Date', 'Name', 'Category', `Amount (${state.currency})`, 'Note']]
            .concat(state.tx.map(t => [t.iso, t.name, t.cat, t.amt.toFixed(2), t.note || '']));
          const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
          const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
          const a = document.createElement('a');
          a.href = url; a.download = `reliquum-statement-${MONTH_SHORT}-${YEAR}.csv`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 800);
          actions.toast('Statement exported · CSV');
        }}>
          <span className="set-ic"><Icon name="i-dl" size={18} /></span>
          <b>Export {MONTH_NAME} statement</b>
          <svg className="ic chev" style={{ width: 17, height: 17 }}><use href="#i-chev" /></svg>
        </button>
        <button className="row-btn" onClick={() => setResetOpen(true)} style={{ color: 'var(--danger, #e5484d)' }}>
          <span className="set-ic"><Icon name="i-coin" size={18} /></span>
          <b>Reset all data</b>
          <svg className="ic chev" style={{ width: 17, height: 17 }}><use href="#i-chev" /></svg>
        </button>
      </div>

      {/* ── Reset confirmation dialog ──────────────────────── */}
      <div className={`scrim${resetOpen ? ' open' : ''}`} onClick={() => setResetOpen(false)} />
      <div className={`confirm-card${resetOpen ? ' open' : ''}`}>
        <p className="confirm-title">Reset all data?</p>
        <p className="confirm-msg">
          This will permanently erase all transactions, balance, and settings. The app will restart as if freshly installed.
        </p>
        <div className="confirm-btns">
          <button className="confirm-cancel" onClick={() => setResetOpen(false)}>Cancel</button>
          <button className="confirm-danger" onClick={() => { setResetOpen(false); actions.resetAllData(); }}>Reset</button>
        </div>
      </div>

      {/* ── Foot ──────────────────────────────────────────────── */}
      <p className="foot">
        {state.bridgeAvailable ? 'Connected to Android · ' : ''}
        Reliquum v2.5 — a quiet ledger for loud lives.
      </p>
    </div>
  );
}
