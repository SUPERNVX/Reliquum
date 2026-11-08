import type { StoreState, StoreActions } from '../hooks/useStore';
import {
  fmt, balance, calcIncomeMonth, calcSpentMonth,
  calcWeekData, calcMonthData,
  getWeekLabels, getMonthLabels,
} from '../utils/formatters';
import { TransactionItem } from '../components/ui/TransactionItem';
import { BarChart } from '../components/ui/BarChart';
import { SYM, RATES, CURRENCY_LOCALE } from '../data/constants';

const MONTH_NAME = new Date().toLocaleString('en-US', { month: 'long' });

interface HomeViewProps {
  state: StoreState;
  actions: StoreActions;
}

export function HomeView({ state, actions }: HomeViewProps) {
  const nativeCurrency = state.nativeCurrency;
  let bal: number;
  if (state.realBalance != null) {
    bal = state.currency === nativeCurrency
      ? state.realBalance
      : state.realBalance / RATES[nativeCurrency] * RATES[state.currency];
  } else {
    bal = balance(state.tx) * RATES[state.currency];
  }

  const [balInt, balDec] = state.privacy
    ? ['••••', '']
    : bal.toFixed(2).split('.');

  const balIntFmt = state.privacy
    ? balInt
    : Number(balInt).toLocaleString(CURRENCY_LOCALE[state.currency]);

  const income = calcIncomeMonth(state.tx);
  const spent = calcSpentMonth(state.tx);

  const { vals, labs, suffix } = state.chartMode === 'week'
    ? {
        vals: calcWeekData(state.tx),
        labs: getWeekLabels(),
        suffix: 'this week',
      }
    : {
        vals: calcMonthData(state.tx),
        labs: getMonthLabels(),
        suffix: 'in the last 6 months',
      };

  const chartTotal = vals.reduce((a, b) => a + b, 0);

  const rows = state.expanded ? state.tx : state.tx.slice(0, 5);

  return (
    <div className="scroll">
      <div className="card hero anim" style={{ '--d': 0 } as React.CSSProperties}>
        <div className="hero-top">
          <span className="label">
            {state.bridgeAvailable ? 'Current balance' : 'Total balance'}
          </span>
          <button className="eye" aria-label="Toggle privacy" onClick={actions.togglePrivacy}>
            {state.privacy
              ? <svg className="ic"><use href="#i-eye-off" /></svg>
              : <svg className="ic"><use href="#i-eye" /></svg>
            }
          </button>
        </div>
        {/* key: replays the balIn swap animation whenever the displayed value changes */}
        <div className="balance" key={balIntFmt}>
          <span className="cur">{SYM[state.currency]}</span>
          <span className="int">{balIntFmt}</span>
          <span className="cents">{state.privacy ? '' : ',' + balDec}</span>
        </div>
        <p className="hero-note">
          {state.bridgeAvailable
            ? 'Synced with Android · Live balance'
            : 'Across 2 accounts · Updated just now'}
        </p>
        <div className="pills">
          <div className="pill in">
            <span className="pill-ic"><svg className="ic" style={{ width: 16, height: 16 }}><use href="#i-in" /></svg></span>
            <div><b>{state.privacy ? '••••••' : '+' + fmt(income, state.currency, false)}</b><span>Income · {MONTH_NAME}</span></div>
          </div>
          <div className="pill out">
            <span className="pill-ic"><svg className="ic" style={{ width: 16, height: 16 }}><use href="#i-out" /></svg></span>
            <div><b>{state.privacy ? '••••••' : '−' + fmt(spent, state.currency, false)}</b><span>Spent · {MONTH_NAME}</span></div>
          </div>
        </div>
      </div>

      <div className="card anim" style={{ '--d': 1 } as React.CSSProperties}>
        <div className="card-head">
          <div>
            <span className="label">Spending</span>
            <h3>{fmt(chartTotal, state.currency, state.privacy)} {suffix}</h3>
          </div>
          <div className="seg" style={{ '--n': 2 } as React.CSSProperties}>
            <button className={state.chartMode === 'week' ? 'is-on' : ''} onClick={() => actions.setChartMode('week')}>Week</button>
            <button className={state.chartMode === 'month' ? 'is-on' : ''} onClick={() => actions.setChartMode('month')}>Month</button>
            <span className="seg-thumb" style={{ '--i': state.chartMode === 'week' ? 0 : 1 } as React.CSSProperties} />
          </div>
        </div>
        <BarChart
          values={vals}
          labels={labs}
          selIdx={state.selIdx}
          onSelect={actions.setSelIdx}
          format={(v) => fmt(v, state.currency, state.privacy)}
        />
      </div>

      <div className="card anim" style={{ '--d': 2 } as React.CSSProperties}>
        <div className="card-head">
          <div>
            <span className="label">Activity</span>
            <h3>Recent transactions</h3>
          </div>
          <button className="link" onClick={actions.toggleExpanded}>
            {state.expanded ? 'Show less' : 'See all'}
          </button>
        </div>
        <div className="txns">
          {rows.map(t => (
            <TransactionItem
              key={t.id}
              transaction={t}
              isNew={t.id === state.newId}
              currency={state.currency}
              userCats={state.userCats}
              onOpenDetail={actions.openDetail}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
