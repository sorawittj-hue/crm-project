import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { STAGE_COLORS, STAGE_LABELS } from '../../lib/constants';
import { formatCurrency, formatThaiDate } from '../../lib/formatters';
import { fetchMemberDeals } from '../../services/apiDeals';
import { toISODate } from '../../utils/workQueue';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/Dialog';
import Tag from '../ui/Tag';

const LIMIT = 100;

/** One person's open deals and what they closed this month. Read only: the deals stay theirs. */
export default function MemberPanel({ member, onClose }) {
  const { data: deals = [], isLoading, isError } = useQuery({
    queryKey: ['member_deals', member.id],
    queryFn: () => fetchMemberDeals(member.id),
    staleTime: 60_000,
  });
  const today = toISODate(new Date());
  const month = today.slice(0, 7);
  const open = deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
  const late = (deal) => deal.expected_close_date && deal.expected_close_date < today;
  const groups = [
    ['เลยวันปิด', open.filter(late)],
    ['ยังเปิดอยู่', open.filter((d) => !late(d))],
    ['ปิดได้เดือนนี้', deals.filter((d) => d.stage === 'won' && (d.actual_close_date || d.updated_at || '').slice(0, 7) === month)],
  ].filter(([, rows]) => rows.length);
  const facts = [
    ['ปิดได้เดือนนี้', formatCurrency(member.won)],
    ['เทียบเป้า', member.percent === null ? 'ไม่ได้ตั้งเป้า' : `${member.percent}%`],
    ['ยังเปิดอยู่', formatCurrency(member.openValue)],
    ['กิจกรรม 7 วัน', member.weekActivities],
  ];

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()} placement="right">
      <DialogContent className="p-0">
        <div className="flex h-full flex-col">
          <div className="border-b border-line p-5 pr-14">
            <DialogTitle>{member.name}</DialogTitle>
            <DialogDescription className="text-[13px]">{member.email}</DialogDescription>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-3">{label}</dt>
                  <dd className="text-[15px] font-semibold tabular-nums text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-8">
            {isLoading && <Loader2 className="mx-auto my-10 animate-spin text-ink-3" size={20} />}
            {isError && <p className="py-10 text-center text-sm text-bad">โหลดดีลไม่ได้ ปิดแล้วเปิดใหม่อีกครั้ง</p>}
            {!isLoading && !isError && !groups.length && <p className="py-10 text-center text-sm text-ink-3">ยังไม่มีดีลที่เปิดอยู่</p>}
            {groups.map(([label, rows]) => (
              <section key={label} className="mt-5">
                <h3 className="text-[13px] font-semibold text-ink-2">{label} ({rows.length})</h3>
                <ul className="mt-1 divide-y divide-line border-y border-line">
                  {rows.slice(0, LIMIT).map((deal) => (
                    <li key={deal.id} className="flex items-center gap-3 py-2.5">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: STAGE_COLORS[deal.stage] }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{deal.company || deal.title}</span>
                        <span className="block truncate text-[13px] text-ink-3">{deal.next_step ? `ต่อไป: ${deal.next_step}` : deal.title}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-medium tabular-nums text-ink">{formatCurrency(deal.value)}</span>
                        {late(deal) && deal.stage !== 'won'
                          ? <Tag tone="bad">{formatThaiDate(deal.expected_close_date)}</Tag>
                          : <span className="block text-xs text-ink-3">{STAGE_LABELS[deal.stage]}{deal.stage !== 'won' && deal.expected_close_date ? ` · ${formatThaiDate(deal.expected_close_date)}` : ''}</span>}
                      </span>
                    </li>
                  ))}
                  {rows.length > LIMIT && <li className="py-3 text-center text-[13px] text-ink-3">แสดง {LIMIT} จาก {rows.length} ดีล</li>}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
