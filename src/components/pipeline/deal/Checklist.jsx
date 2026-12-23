import { Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { PLAYBOOK } from './playbook';

/** Suggested steps for the stage the deal is in. Ticks are saved on the deal. */
export default function Checklist({ deal, onUpdate }) {
  const steps = PLAYBOOK[deal.stage] || [];
  const progress = deal.metadata?.checklist_progress || {};
  // Some keys repeat across stages, so ticks are stored per stage. Older ticks had the bare key.
  const isDone = (key) => progress[`${deal.stage}.${key}`] ?? Boolean(progress[key]);
  const toggle = (key) => onUpdate(deal.id, { metadata: { ...(deal.metadata || {}), checklist_progress: { ...progress, [`${deal.stage}.${key}`]: !isDone(key) } } });
  const done = steps.filter(([key]) => isDone(key)).length;

  return (
    <section>
      <div className="flex items-baseline justify-between">
        <h3 className="text-[15px] font-semibold text-ink">เช็กลิสต์ขั้นนี้</h3>
        <span className="text-[13px] tabular-nums text-ink-3">{done}/{steps.length}</span>
      </div>
      <ul className="mt-2">
        {steps.map(([key, text]) => (
          <li key={key}>
            <button type="button" role="checkbox" aria-checked={isDone(key)} onClick={() => toggle(key)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-sunken">
              <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border', isDone(key) ? 'border-brand bg-brand text-on-brand' : 'border-line-strong')}>{isDone(key) && <Check size={13} strokeWidth={3} />}</span>
              <span className={isDone(key) ? 'text-ink-3 line-through' : 'text-ink'}>{text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
