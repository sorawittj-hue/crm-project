import { useId } from 'react';

/** A labelled input, select or textarea. */
export default function Field({ label, hint, error, className, as: Control = 'input', ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</label>
      <Control id={id} className={Control === 'textarea' ? 'field h-auto py-2.5 leading-relaxed' : 'field h-10'} aria-invalid={error ? true : undefined} {...props} />
      {error ? <p role="alert" className="mt-1 text-xs text-bad">{error}</p> : hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}
