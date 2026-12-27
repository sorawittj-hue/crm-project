import { cn } from '../../lib/utils';

const TONES = { good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', brand: 'bg-brand-soft text-brand-ink' };
/** A short status word. `tone`: good, warn, bad, brand, or none for neutral. */
export default function Tag({ tone, children }) {
  return (
    <span className={cn('whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium', TONES[tone] || 'bg-sunken text-ink-2')}>{children}</span>
  );
}
