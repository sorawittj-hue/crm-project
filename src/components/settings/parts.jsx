import { cn } from '../../lib/utils';

/** One settings block: what it is, an optional action on the right, then the content. */
export function Section({ title, note, action, children }) {
  return (
    <section className="border-t border-line pt-8 first:border-t-0 first:pt-0 [&:not(:first-child)]:!mt-10">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
          {note && <p className="mt-0.5 text-[13px] text-ink-3">{note}</p>}
        </div>
        {action}
      </header>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

export const Rows = ({ children }) => <ul className="divide-y divide-line border-t border-line">{children}</ul>;

/** Label on the left, value or control on the right. */
export function Row({ label, note, children, className }) {
  return (
    <li className={cn('flex items-center justify-between gap-4 py-3.5', className)}>
      <div className="min-w-0">
        <p className="text-sm text-ink">{label}</p>
        {note && <p className="mt-0.5 text-[13px] text-ink-3">{note}</p>}
      </div>
      <div className="shrink-0 text-right text-sm font-medium tabular-nums text-ink">{children}</div>
    </li>
  );
}

export function Switch({ checked, onChange, label, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line-strong', className)}
    >
      <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full transition-[transform,background-color]', checked ? 'translate-x-5 bg-on-brand' : 'bg-white')} />
    </button>
  );
}
