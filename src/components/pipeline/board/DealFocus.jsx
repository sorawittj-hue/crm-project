import { useMemo, useState } from 'react';
import CompanyTile from '../../ui/CompanyTile';
import { STAGE_COLORS, STAGE_LABELS } from '../../../lib/constants';
import { formatCurrency } from '../../../lib/formatters';
import { cn } from '../../../lib/utils';

const daysLeft = (deal) => deal.normalized?.daysUntilClose ?? null;
const SORTS = {
  focus: ['ควรทำก่อน', (a, b) => (b.focusScore || 0) - (a.focusScore || 0)],
  urgency: ['ใกล้ครบกำหนด', (a, b) => (daysLeft(a) ?? 9999) - (daysLeft(b) ?? 9999)],
  value: ['มูลค่าสูงสุด', (a, b) => Number(b.value || 0) - Number(a.value || 0)],
  probability: ['โอกาสปิดสูงสุด', (a, b) => Number(b.probability || 0) - Number(a.probability || 0)],
};

function timing(deal) {
  const days = daysLeft(deal);
  if (days === null) return { text: 'ไม่มีวันปิด' };
  if (days < 0) return { text: `เลยกำหนด ${-days} วัน`, late: true };
  return { text: days ? `ปิดใน ${days} วัน` : 'ครบกำหนดวันนี้' };
}

/**
 * Work through open deals one at a time: the queue on the left, the full deal on the right.
 * On small screens a tap opens the deal panel instead.
 */
export default function DealFocus({ deals, pinnedIds, activeId, onActivate, onOpen, renderDeal }) {
  const [sort, setSort] = useState('focus');
  const queue = useMemo(() => {
    const open = deals.filter((d) => !['won', 'lost'].includes(d.stage)).sort(SORTS[sort][1]);
    return [...open.filter((d) => pinnedIds.includes(d.id)), ...open.filter((d) => !pinnedIds.includes(d.id))];
  }, [deals, pinnedIds, sort]);
  const active = queue.find((d) => d.id === activeId) || queue[0];

  if (!active) return <p className="card px-6 py-14 text-center text-sm text-ink-3">ไม่มีดีลที่เปิดอยู่ตามตัวกรองนี้</p>;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
      <section className="card flex max-h-[760px] flex-col overflow-hidden" aria-label="คิวดีล">
        <header className="flex items-center justify-between gap-2 border-b border-line py-2 pl-4 pr-2">
          <h2 className="text-sm font-semibold text-ink">{queue.length} ดีล</h2>
          <select aria-label="เรียงคิว" value={sort} onChange={(e) => setSort(e.target.value)} className="h-8 rounded-md bg-transparent text-[13px] text-ink-2 hover:bg-sunken">
            {Object.entries(SORTS).map(([id, [label]]) => <option key={id} value={id} className="bg-surface text-ink">{label}</option>)}
          </select>
        </header>
        <ol className="divide-y divide-line overflow-y-auto">
          {queue.map((deal) => {
            const { text, late } = timing(deal);
            const current = deal.id === active.id;
            return (
              <li key={deal.id}>
                <button
                  type="button"
                  aria-current={current ? 'true' : undefined}
                  onClick={() => { onActivate(deal.id); if (!window.matchMedia('(min-width: 1024px)').matches) onOpen(deal); }}
                  className={cn('flex w-full items-start gap-3 px-4 py-3 text-left transition-colors', current ? 'lg:bg-brand-soft' : 'hover:bg-sunken/60')}
                >
                  <CompanyTile name={deal.company || deal.title} className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium text-ink">{deal.company || deal.title}</span>
                      <span className="shrink-0 text-sm font-medium tabular-nums text-ink">{formatCurrency(deal.value)}</span>
                    </span>
                    {deal.company && <span className="block truncate text-[13px] text-ink-3">{deal.title}</span>}
                    <span className="mt-1 flex items-center gap-2 text-xs text-ink-3">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STAGE_COLORS[deal.stage] }} />
                      {STAGE_LABELS[deal.stage]}
                      <span className={cn('ml-auto', late && 'text-bad')}>{text}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="card hidden h-[760px] overflow-hidden lg:block" aria-label="รายละเอียดดีล">{renderDeal(active)}</section>
    </div>
  );
}
