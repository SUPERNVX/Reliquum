import { useState, useRef, useCallback, useEffect } from 'react';
import type { StoreState, StoreActions } from '../hooks/useStore';
import type { CurrencyCode } from '../types';
import { bridgeAvailable, checkNotificationPermission } from '../hooks/bridge';

interface OnboardingViewProps {
  state: StoreState;
  actions: StoreActions;
}

const CURS: { key: CurrencyCode; symbol: string; label: string; sub: string }[] = [
  { key: 'BRL', symbol: 'R$', label: 'Real', sub: 'Brazilian Real' },
  { key: 'USD', symbol: '$', label: 'Dollar', sub: 'US Dollar' },
  { key: 'EUR', symbol: '€', label: 'Euro', sub: 'Euro' },
];

export function OnboardingView({ state, actions }: OnboardingViewProps) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('BRL');
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<'in' | 'out'>('in');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const goNext = useCallback(() => {
    if (timerRef.current) return;
    setDir('out');
    timerRef.current = setTimeout(() => {
      setStep(s => s + 1);
      setDir('in');
      timerRef.current = null;
    }, 320);
  }, []);

  const handleFinish = () => {
    actions.setOnboardingName(name);
    actions.setOnboardingCurrency(currency);
    actions.completeOnboarding();
  };

  // Auto-skip permission step if bridge is not available
  useEffect(() => {
    if (step === 2 && !bridgeAvailable()) {
      goNext();
    }
  }, [step, goNext]);

  // Refresh permission status when user returns from Settings
  useEffect(() => {
    if (step !== 2) return;
    const handler = () => {
      if (bridgeAvailable()) {
        const granted = checkNotificationPermission();
        actions.refreshNotificationPermission();
        // force re-render by checking state
        if (granted) goNext();
      }
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, [step, actions, goNext]);

  return (
    <div className="onboard">
      <div className={`onboard-step onboard-step--${dir}`} key={step}>
        {step === 0 && (
          <>
            <div className="onboard-logo">Reliquum</div>
            <p className="onboard-sub">A quiet ledger for loud lives.</p>
            <p className="onboard-label">What's your name?</p>
            <input
              className="onboard-input"
              placeholder="Your name"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter' && name.trim()) goNext(); }}
            />
            <button className="cta onboard-cta" disabled={!name.trim()} onClick={goNext}>
              Continue
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <p className="onboard-label">Choose your currency</p>
            <div className="onboard-cards">
              {CURS.map(c => (
                <button
                  key={c.key}
                  className={`onboard-card${currency === c.key ? ' is-sel' : ''}`}
                  onClick={() => setCurrency(c.key)}
                >
                  <span className="onboard-card-cur">{c.symbol}</span>
                  <div>
                    <p className="onboard-card-label">{c.label}</p>
                    <p className="onboard-card-sub">{c.sub}</p>
                  </div>
                </button>
              ))}
            </div>
            <button className="cta onboard-cta" onClick={goNext}>
              Continue
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="onboard-bell-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 15v-4a6 6 0 1 0-12 0v4l-1.6 2.6h15.2L18 15z"/>
                <path d="M10 20.4a2.2 2.2 0 0 0 4 0"/>
              </svg>
            </div>
            <p className="onboard-label" style={{ marginTop: 12 }}>Notification access</p>
            <p className="onboard-sub" style={{ marginTop: 6, lineHeight: 1.5 }}>
              To automatically detect & record Samsung Pay payments,
              Reliquum needs <b>notification access</b>.
            </p>
            <div style={{
              margin: '18px 0 8px', padding: '10px 16px',
              borderRadius: 10, fontSize: 13,
              background: 'var(--card)',
              color: state.notificationGranted ? '#4ade80' : '#f87171',
              fontWeight: 600,
            }}>
              {state.notificationGranted
                ? '✅ Permission granted'
                : '❌ Permission required'}
            </div>
            <div className="onboard-btn-row">
              <button className="cta onboard-cta" onClick={() => {
                actions.openNotificationSettings();
              }}>
                Grant access
              </button>
              <button
                className="cta onboard-cta"
                style={{ background: 'var(--card)', color: 'var(--fg)', marginTop: 0 }}
                onClick={goNext}
              >
                Skip for now
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="onboard-check">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#FFF6EC" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="onboard-done-name">You're all set, {name}!</p>
            <p className="onboard-done-sub">
              Currency: {CURS.find(c => c.key === currency)?.symbol} {CURS.find(c => c.key === currency)?.label}
            </p>
            <button className="cta onboard-cta" onClick={handleFinish}>
              Start tracking
            </button>
          </>
        )}
      </div>

      <div className="onboard-dots">
        {[0, 1, 2].map(i => {
          const dotStep = bridgeAvailable() ? i : (i < 2 ? i : 3);
          return <span key={i} className={`onboard-dot${dotStep === step ? ' is-active' : ''}`} />;
        })}
      </div>
    </div>
  );
}
