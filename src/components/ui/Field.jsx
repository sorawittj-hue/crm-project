import { useId } from 'react';
import { cn } from '../../lib/utils';

/** A labelled input, select or textarea. */
export default function Field({ label, hint, error, className, as: Control = 'input', ...props }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</label>
      <Control
        id={id}
        className={cn('field', Control === 'textarea' ? 'h-auto py-2.5 leading-relaxed' : 'h-10', error && 'border-bad focus:border-bad')}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('mt-1 text-xs', error ? 'text-bad' : 'text-ink-3')}>{note}</p>}
    </div>
  );
}
