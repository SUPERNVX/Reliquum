import type { StoreState } from '../hooks/useStore';
import { CATS, EXP_CATS } from '../data/constants';
import {
  fmt0, fmt, calcMonthIncome, calcMonthSpent,
  getMonthLabels, calcLastMonthSpent,
} from '../utils/formatters';
import { DonutChart } from '../components/ui/DonutChart';
import { BudgetBar } from '../components/ui/BudgetBar';
import { MonthlyChart } from '../components/ui/MonthlyChart';

interface InsightsViewProps {
  state: StoreState;
}

export function InsightsView({ state }: InsightsViewProps) {
  const allCats = { ...CATS, ...state.userCats };

  const totals: Record<string, number> = {};
  state.tx.forEach(t => {
    if (t.amt < 0) totals[t.cat] = (totals[t.cat] || 0) + -t.amt;
  });
  const entries = Object.entries(totals)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);

  const donutEntries = entries.map(([k, v]) => ({
    key: k,
    label: allCats[k]?.label || k,
    value: v,
    color: allCats[k]?.color || allCats[k]?.cssVar || 'var(--muted)',
  }));

  const lastMonth = calcLastMonthSpent(state.tx);
  const monthLabs = getMonthLabels();
  // Monthly envelopes: builtin expense cats + custom expense cats
  // (custom cats default to expense when `kind` is missing).
  const envelopeKeys = [
    ...EXP_CATS,
    ...Object.keys(state.userCats).filter(
      k => !(k in CATS) && (state.userCats[k].kind ?? 'expense') === 'expense',
    ),
  ];  const prevLabel = monthLabs[monthLabs.length - 2]; // e.g. 'Jun'
  const dPct = lastMonth > 0
    ? Math.round((lastMonth - total) / lastMonth * 100)
    : 0;
  const deltaText = lastMonth > 0
    ? (dPct >= 0 ? '↓ ' : '↑ ') + Math.abs(dPct) + '% vs ' + prevLabel
    : 'No prior month data';

  const fmtMonth = (v: number) => fmt(v, state.currency, state.privacy);

  const monthIncome = calcMonthIncome(state.tx);
  const monthSpent = calcMonthSpent(state.tx);

  return (
    <div className="scroll">
      <div className="card anim" style={{ '--d': 0 } as React.CSSProperties}>
        <div className="card-head" style={{ marginBottom: 16 }}>
          <div>
            <span className="label">Overview</span>
            <h3>Where it goes</h3>
            <span className="delta">{deltaText}</span>
          </div>
        </div>
        <DonutChart
          entries={donutEntries}
          total={total}
          format={(v) => fmt0(v, state.currency, state.privacy)}
        />
      </div>

      <div className="card anim" style={{ '--d': 1 } as React.CSSProperties}>
        <div className="card-head">
          <div>
            <span className="label">Budgets</span>
            <h3>Monthly envelopes</h3>
          </div>
        </div>
        {envelopeKeys.map((k, i) => (
          <BudgetBar
            key={k}
            label={allCats[k]?.label || k}
            spent={totals[k] || 0}
            budget={0}
            color={allCats[k]?.color || allCats[k]?.cssVar || 'var(--muted)'}
            currency={state.currency}
            delay={i * 70 + 150}
          />
        ))}
      </div>

      <div className="card anim" style={{ '--d': 2 } as React.CSSProperties}>
        <div className="card-head">
          <div>
            <span className="label">Trends</span>
            <h3>Income vs Expenses</h3>
          </div>
        </div>
        <MonthlyChart
          key={state.view === 'insights' ? 'play' : 'idle'}
          labels={monthLabs}
          income={monthIncome}
          spent={monthSpent}
          format={fmtMonth}
        />
      </div>
    </div>
  );
}
