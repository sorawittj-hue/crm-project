import { useMemo } from 'react';
import { formatFullCurrency, formatThaiDate } from '../../lib/formatters';
import { getUpcomingRenewals } from '../../utils/salesIntelligence';
import { calendarDaysBetween } from '../../utils/workQueue';
import Tag from '../ui/Tag';

export default function RenewalsBoard({ deals, customers, onDealClick }) {
  const renewals = useMemo(() => getUpcomingRenewals(deals, customers, new Date(), 90) || [], [deals, customers]);

  if (!renewals.length) {
    return (
      <div className="card px-6 py-14 text-center">
        <p className="text-[15px] font-medium text-ink">ไม่มีสัญญาครบกำหนดใน 90 วัน</p>
        <p className="mt-1 text-sm text-ink-3">เปิดดีล แล้วไปที่แท็บแก้ไข ติ๊กสัญญาที่ต้องต่ออายุและใส่วันที่ เพื่อให้ขึ้นที่นี่</p>
      </div>
    );
  }
  return (
    <ul className="card divide-y divide-line">
      {renewals.map((deal) => {
        const days = calendarDaysBetween(new Date(), deal.renewal_date);
        return (
          <li key={deal.id}>
            <button type="button" onClick={() => onDealClick(deal)} className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-sunken">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{deal.title || deal.company}</span>
                <span className="block truncate text-[13px] text-ink-3">{deal.company} · ครบ {formatThaiDate(deal.renewal_date)}</span>
              </span>
              <span className="text-sm font-medium tabular-nums text-ink">{formatFullCurrency(deal.value)}</span>
              <Tag tone={days <= 14 ? 'bad' : days <= 30 ? 'warn' : undefined}>{days < 0 ? `เลย ${-days} วัน` : `อีก ${days} วัน`}</Tag>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
