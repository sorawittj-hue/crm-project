import { useState } from 'react';
import { CalendarClock, FileText, Loader2, Mail, MessageSquare, Phone, Users } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useAddActivity } from '../../../hooks/useActivities';
import { formatThaiDateTime } from '../../../lib/formatters';
import { Button } from '../../ui/Button';
import { Textarea } from '../../ui/Textarea';

const TYPES = [
  { id: 'call', label: 'โทร', icon: Phone },
  { id: 'meeting', label: 'ประชุม', icon: Users },
  { id: 'email', label: 'อีเมล', icon: Mail },
  { id: 'whatsapp', label: 'แชต', icon: MessageSquare },
  { id: 'note', label: 'โน้ต', icon: FileText },
];

export default function HistoryTab({ deal, activities, isLoading }) {
  const [type, setType] = useState('call');
  const [text, setText] = useState('');
  const addActivity = useAddActivity();
  const { guard } = useAccessGuard();

  const save = (e) => {
    e.preventDefault();
    const label = TYPES.find((t) => t.id === type).label;
    const note = text.trim();
    guard(() => addActivity.mutate(
      { deal_id: deal.id, type, title: note ? `${label}: ${note.split('\n')[0].slice(0, 120)}` : label, description: note || null, completed_at: new Date().toISOString() },
      { onSuccess: () => setText('') },
    ));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="space-y-3">
        <div className="seg max-w-full overflow-x-auto no-scrollbar">
          {TYPES.map((t) => <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)}>{t.label}</button>)}
        </div>
        <Textarea aria-label="รายละเอียด" placeholder="คุยอะไรกันบ้าง" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex justify-end"><Button type="submit" size="sm" disabled={addActivity.isPending}>{addActivity.isPending && <Loader2 size={14} className="animate-spin" />} บันทึก</Button></div>
      </form>

      {isLoading && <Loader2 className="mx-auto animate-spin text-ink-3" size={20} />}
      {!isLoading && !activities.length && <p className="py-6 text-center text-sm text-ink-3">ยังไม่มีประวัติ บันทึกครั้งแรกได้ด้านบน</p>}
      {activities.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {activities.map((a) => {
            const waiting = a.scheduled_at && !a.completed_at;
            const Icon = TYPES.find((t) => t.id === a.type)?.icon || CalendarClock;
            const extra = a.description && !a.title?.endsWith(a.description) ? a.description : '';
            return (
              <li key={a.id} className="flex gap-3 py-3">
                <Icon size={16} className="mt-0.5 shrink-0 text-ink-3" />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm text-ink">{a.title}</p>
                  {extra && <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-ink-2">{extra}</p>}
                  <p className="mt-0.5 text-xs text-ink-3">{waiting ? <span className="text-warn">นัด {formatThaiDateTime(a.scheduled_at)}</span> : formatThaiDateTime(a.completed_at || a.created_at)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
