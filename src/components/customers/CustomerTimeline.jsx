import { useMemo } from 'react';
import { CalendarClock, FileText, Mail, MessageSquare, Phone, Users } from 'lucide-react';
import { formatThaiDateTime } from '../../lib/formatters';

const ICONS = { call: Phone, email: Mail, meeting: Users, note: FileText, task: CalendarClock, whatsapp: MessageSquare };
const when = (a) => a.completed_at || a.scheduled_at || a.created_at;

/** Everything logged on this customer or on any of their deals, newest first. */
export default function CustomerTimeline({ customer, activities }) {
  const rows = useMemo(() => {
    const titles = new Map(customer.dealStats.deals.map((d) => [d.id, d.title]));
    return activities
      .filter((a) => titles.has(a.deal_id) || (a.customer_id && a.customer_id === customer.id))
      .map((a) => ({ ...a, dealTitle: titles.get(a.deal_id) }))
      .sort((a, b) => new Date(when(b)) - new Date(when(a)));
  }, [customer, activities]);

  if (!rows.length) return <p className="text-sm text-ink-3">ยังไม่มีประวัติ การโทร นัด และบันทึกในดีลของลูกค้ารายนี้จะรวมอยู่ที่นี่</p>;

  return (
    <ul className="divide-y divide-line">
      {rows.map((a) => {
        const Icon = ICONS[a.type] || FileText;
        const waiting = a.scheduled_at && !a.completed_at;
        return (
          <li key={a.id} className="flex gap-3 py-3 first:pt-0">
            <Icon size={16} className="mt-0.5 shrink-0 text-ink-3" />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm text-ink">{a.title}</p>
              {a.description && !a.title?.endsWith(a.description) && <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-ink-2">{a.description}</p>}
              <p className="mt-0.5 text-xs text-ink-3">
                {waiting ? <span className="text-warn">นัด {formatThaiDateTime(when(a))}</span> : formatThaiDateTime(when(a))}
                {a.dealTitle && ` · ${a.dealTitle}`}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
