import { useState, useMemo } from 'react';
import type { StoreState, StoreActions } from '../hooks/useStore';
import { TransactionRow } from '../components/ui/TransactionRow';
import { Icon } from '../components/ui/Icon';

interface ActivityViewProps {
  state: StoreState;
  actions: StoreActions;
}

type Filter = 'All' | 'Income' | 'Expense';

const FILTERS: Filter[] = ['All', 'Income', 'Expense'];

function getDateGroup(iso: string): string {
  const parts = iso.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const txDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = today.getTime() - txDate.getTime();
  const days = Math.floor(diff / 86400000);

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en-US', { weekday: 'long' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ActivityView({ state, actions }: ActivityViewProps) {
  const [filter, setFilter] = useState<Filter>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return state.tx.filter(t => {
      if (filter === 'Income' && t.amt <= 0) return false;
      if (filter === 'Expense' && t.amt >= 0) return false;
      if (query && !t.name.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [state.tx, filter, query]);

  const grouped = useMemo(() => {
    const groups = new Map<string, typeof filtered>();
    for (const t of filtered) {
      const key = getDateGroup(t.iso);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(t);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  // Continuous stagger index across date groups (rows animate per index)
  const groupsWithOffset = useMemo(() => {
    let n = 0;
    return grouped.map(([label, txs]) => {
      const start = n;
      n += txs.length;
      return { label, txs, start };
    });
  }, [grouped]);

  return (
    <div className="scroll">
      <div className="search-bar anim" style={{ '--d': 0 } as React.CSSProperties}>
        <Icon name="i-search" className="search-icon" size={16} />
        <input
          type="text"
          placeholder="Search transactions"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      <div className="filter-pills anim" style={{ '--d': 1 } as React.CSSProperties}>
        {FILTERS.map(f => (
          <button
            key={f}
            className={`filter-pill${filter === f ? ' is-sel' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="tx-groups anim" key={filter} style={{ '--d': 2 } as React.CSSProperties}>
        {groupsWithOffset.map(({ label, txs, start }) => (
          <div key={label} className="tx-group">
            <p className="tx-group-label">{label}</p>
            {txs.map((t, i) => (
              <TransactionRow key={t.id} transaction={t} index={start + i} currency={state.currency} userCats={state.userCats} onOpenDetail={actions.openDetail} />
            ))}
          </div>
        ))}
        {grouped.length === 0 && (
          <p className="tx-empty">No transactions found.</p>
        )}
      </div>
    </div>
  );
}
