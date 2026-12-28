import { useId } from 'react';
import MoneyInput from '../ui/MoneyInput';

export function NumberField({ label, unit, hint, value, onChange, money, ...props }) {
  const id = useId();
  const Control = money ? MoneyInput : 'input';
  const kind = money ? {} : { type: 'number', inputMode: 'decimal', min: '0' };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</label>
      <div className="relative">
        <Control id={id} {...kind} value={value} onChange={(e) => onChange(e.target.value)} className="field h-11 pr-14 tabular-nums" {...props} />
        {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-ink-3">{unit}</span>}
      </div>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

export function SelectField({ label, value, onChange, options }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="field h-11">
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </div>
  );
}

/** One headline answer plus the numbers behind it. `rows`: [label, value] */
export function Answer({ label, value, unit, note, rows = [] }) {
  return (
    <div>
      <p className="text-[13px] text-ink-3">{label}</p>
      <p className="number-display mt-0.5 text-3xl text-ink">
        {value} {unit && <span className="text-lg text-ink-3">{unit}</span>}
      </p>
      {note && <p className="mt-1 text-[13px] text-ink-2">{note}</p>}
      {rows.length > 0 && (
        <dl className="mt-3 divide-y divide-line border-t border-line text-sm">
          {rows.map(([name, text]) => (
            <div key={name} className="flex justify-between gap-4 py-2">
              <dt className="text-ink-3">{name}</dt>
              <dd className="text-right font-medium tabular-nums text-ink">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
