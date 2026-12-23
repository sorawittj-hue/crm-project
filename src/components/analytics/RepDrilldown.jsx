import { formatCurrency } from '../../lib/formatters';
import { STAGE_COLORS, STAGE_LABELS } from '../../lib/constants';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';

/** One member's numbers and deals. `member` comes from buildSalesReport. */
export default function RepDrilldown({ member, onClose }) {
  if (!member) return null;
  const deals = [...member.deals].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));
  const facts = [
    ['ปิดได้', formatCurrency(member.won)],
    ['ยังเปิดอยู่', formatCurrency(member.open)],
    ['อัตราปิดได้', member.winRate === null ? '–' : `${member.winRate}%`],
    ['เป้าเดือนนี้', member.goalPercent === null ? 'ไม่ได้ตั้ง' : `${member.goalPercent}%`],
  ];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose?.()} className="max-w-xl">
      <DialogContent className="flex max-h-[85dvh] flex-col overflow-hidden p-0">
        <div className="border-b border-line p-5">
          <DialogTitle className="text-lg font-semibold text-ink">{member.name}</DialogTitle>
          <DialogDescription className="text-[13px] text-ink-3">{member.role || 'ทีมขาย'}</DialogDescription>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-ink-3">{label}</dt>
                <dd className="text-[15px] font-semibold tabular-nums text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
          {deals.slice(0, 50).map((deal) => (
            <li key={deal.id} className="flex items-center gap-3 py-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: STAGE_COLORS[deal.stage] }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{deal.company || deal.title}</span>
                <span className="block truncate text-[13px] text-ink-3">{deal.title}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-medium tabular-nums text-ink">{formatCurrency(deal.value)}</span>
                <span className="block text-xs text-ink-3">{STAGE_LABELS[deal.stage] || deal.stage}</span>
              </span>
            </li>
          ))}
          {!deals.length && <li className="py-8 text-center text-[13px] text-ink-3">ไม่มีดีลในช่วงนี้</li>}
          {deals.length > 50 && <li className="py-3 text-center text-[13px] text-ink-3">แสดง 50 ดีลที่มูลค่าสูงสุดจาก {deals.length} ดีล</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
