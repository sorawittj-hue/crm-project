import { useMemo } from 'react';
import { formatFullCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { dailyChanges } from '../../utils/salesSheet';
import { toLocalDay } from '../../utils/workQueue';

const SHOWN = 10;
const monthName = (month) => new Date(2024, month - 1, 1).toLocaleDateString('th-TH', { month: 'short' });

/** What the file gained between reading days. The workbook itself only keeps the monthly total. */
export default function DailyChanges({ rows, who }) {
  const days = useMemo(() => dailyChanges(rows, who).slice(0, SHOWN), [rows, who]);
  return (
    <section className="card p-5">
      <h2 className="text-[15px] font-semibold text-ink">ยอดที่เปลี่ยนแต่ละวัน</h2>
      <p className="text-[13px] text-ink-3">นับตามวันที่แอพอ่านไฟล์</p>
      {days.length === 0 ? (
        <p className="mt-4 text-sm text-ink-2">เริ่มเก็บแล้ว เมื่อยอดในไฟล์เปลี่ยนในวันถัดไปจะแสดงที่นี่</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {days.map(({ day, changes }) => (
            <li key={day} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <span className="text-ink-2">{toLocalDay(day).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              <span className="flex flex-wrap justify-end gap-x-4 gap-y-1">
                {changes.map(({ month, delta }) => (
                  <span key={month} className="tabular-nums">
                    <span className="text-[13px] text-ink-3">{monthName(month)}</span>{' '}
                    <span className={cn('font-medium', delta > 0 ? 'text-good' : 'text-bad')}>{delta > 0 ? '+' : '−'}{formatFullCurrency(Math.abs(delta))}</span>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
