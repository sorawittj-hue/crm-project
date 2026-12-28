import { useState } from 'react';
import { CalendarClock, Check, FileText, Loader2, Mail, MessageSquare, Phone, Trash2, Users } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useAddActivity, useDeleteActivity, useUpdateActivity } from '../../../hooks/useActivities';
import { formatThaiDateTime } from '../../../lib/formatters';
import { Button } from '../../ui/Button';
import ConfirmDialog from '../../ui/ConfirmDialog';
import { Textarea } from '../../ui/Textarea';
import { RowsSkeleton } from '../../ui/Skeleton';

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
  const [removing, setRemoving] = useState(null);
  const addActivity = useAddActivity();
  const updateActivity = useUpdateActivity();
  const deleteActivity = useDeleteActivity();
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

      {isLoading && <RowsSkeleton />}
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
                {waiting && <Button variant="outline" size="xs" disabled={updateActivity.isPending} onClick={() => guard(() => updateActivity.mutate({ id: a.id, updates: { completed_at: new Date().toISOString() } }))}><Check size={14} /> เสร็จแล้ว</Button>}
                <button type="button" className="icon-btn shrink-0 hover:text-bad" aria-label={`ลบ ${a.title}`} onClick={() => guard(() => setRemoving(a))}><Trash2 size={15} /></button>
              </li>
            );
          })}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="ลบกิจกรรมนี้?"
        description={`"${removing?.title || ''}" จะหายไปจากประวัติและกู้คืนไม่ได้`}
        confirmLabel="ลบ"
        onConfirm={() => deleteActivity.mutateAsync(removing.id)}
      />
    </div>
  );
}
