interface SegmentedControlProps {
  options: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}

export function SegmentedControl({ options, value, onChange, className = '' }: SegmentedControlProps) {
  const idx = options.findIndex(o => o.key === value);
  const n = options.length;

  return (
    <div className={`seg${n === 3 ? ' seg-3' : ''} ${className}`} style={{ '--n': n, '--i': idx } as React.CSSProperties}>
      {options.map(o => (
        <button key={o.key} className={o.key === value ? 'is-on' : ''} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
      <span className="seg-thumb" />
    </div>
  );
}
