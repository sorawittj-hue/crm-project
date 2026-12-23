import { cn } from '../../lib/utils';
import { formatCurrency } from '../../lib/formatters';

export function Panel({ title, note, aside, className, children }) {
  return (
    <section className={cn('card p-5', className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {note && <p className="mt-0.5 text-[13px] text-ink-3">{note}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return <p className="py-8 text-center text-[13px] text-ink-3">{children}</p>;
}

export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
      {items.map(({ label, color, dashed }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span
            className={cn(dashed ? 'w-4 border-t border-dashed border-ink' : 'h-2.5 w-2.5 rounded-sm')}
            style={dashed ? undefined : { backgroundColor: color }}
          />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bars on one shared scale. `rows`: { key, label, value, detail } */
export function BarList({ rows, format = formatCurrency }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.key ?? row.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-ink">{row.label}</span>
            <span className="shrink-0 tabular-nums">
              {row.detail && <span className="mr-2 text-ink-3">{row.detail}</span>}
              <span className="font-medium text-ink">{format(row.value)}</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-r bg-sunken">
            <div className="h-full rounded-r" style={{ width: `${(row.value / max) * 100}%`, backgroundColor: row.color || 'rgb(var(--c-stage-contact))' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Tooltip for month charts. `lines`: (point) => [[label, text], …] */
export function MonthTip({ active, payload, lines }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-pop">
      <p className="mb-1 text-ink-3">{point.full}</p>
      {lines(point).map(([label, text]) => (
        <p key={label} className="flex justify-between gap-5 text-ink-2">
          {label} <span className="font-medium tabular-nums text-ink">{text}</span>
        </p>
      ))}
    </div>
  );
}
