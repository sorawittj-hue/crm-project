import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useAddActivity, useUpdateActivity } from '../../../hooks/useActivities';
import { formatFullCurrency } from '../../../lib/formatters';
import { STAGE_LABELS } from '../../../lib/constants';
import { aiText, callGeminiAPI } from '../../../services/ai';
import { addDays, calendarDaysBetween, toISODate } from '../../../utils/workQueue';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';

const CHIPS = [[1, 'พรุ่งนี้'], [3, '3 วัน'], [7, '1 สัปดาห์'], [14, '2 สัปดาห์']];
const inDays = (days) => toISODate(addDays(new Date(), days));

/** The one thing to do next on this deal, with a date. Saving also books the follow-up task. */
export default function NextStep({ deal, activities, onUpdate, canUseAi, onSaved }) {
  const [text, setText] = useState('');
  const [date, setDate] = useState(() => inDays(3));
  const [closeOld, setCloseOld] = useState(true);
  const [busy, setBusy] = useState(null);
  const addActivity = useAddActivity();
  const updateActivity = useUpdateActivity();
  const { guard } = useAccessGuard();
  const { error } = useToast();

  const pending = activities.filter((a) => a.scheduled_at && !a.completed_at).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  const due = pending[0] ? calendarDaysBetween(new Date(), pending[0].scheduled_at) : null;
  const dueText = due === null ? null : due < 0 ? `เลยนัด ${-due} วัน` : due === 0 ? 'วันนี้' : due === 1 ? 'พรุ่งนี้' : `อีก ${due} วัน`;

  const save = (e) => {
    e.preventDefault();
    const title = text.trim();
    if (!title || !date || busy) return;
    guard(async () => {
      setBusy('save');
      try {
        await addActivity.mutateAsync({ deal_id: deal.id, type: 'task', title, description: null, scheduled_at: new Date(`${date}T09:00:00`).toISOString() });
        const now = new Date().toISOString();
        if (closeOld) pending.forEach((task) => updateActivity.mutate({ id: task.id, deal_id: deal.id, updates: { completed_at: now } }));
        onUpdate(deal.id, { next_step: title, last_activity: now });
        setText('');
        setDate(inDays(3));
        onSaved?.();
      } catch {
        // The hook shows the error; what was typed stays
      } finally {
        setBusy(null);
      }
    });
  };

  const suggest = async () => {
    setBusy('ai');
    const last = activities.slice(0, 3).map((a) => a.title).join(', ') || 'ไม่มี';
    const reply = aiText(await callGeminiAPI(`ดีล "${deal.title}" ของ ${deal.company || 'ลูกค้า'} มูลค่า ${formatFullCurrency(deal.value)} ขั้นตอน ${STAGE_LABELS[deal.stage]} กิจกรรมล่าสุด: ${last}
แนะนำสิ่งที่ควรทำถัดไปหนึ่งอย่าง ไม่เกิน 15 คำ ภาษาไทย ตอบเฉพาะสิ่งที่ต้องทำ`));
    setBusy(null);
    if (reply) setText(reply.replace(/^["“]|["”]$/g, ''));
    else error('AI ยังตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง');
  };

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-ink">ขั้นตอนถัดไป</h3>
        {dueText && <span className={cn('text-[13px] font-medium', due <= 0 ? 'text-bad' : 'text-ink-3')}>{dueText}</span>}
      </div>
      <p className={cn('mt-1 text-sm', deal.next_step ? 'text-ink' : 'text-ink-3')}>{deal.next_step || 'ยังไม่ได้กำหนด'}</p>

      <form onSubmit={save} className="mt-3 space-y-2.5">
        <div className="relative">
          <input aria-label="สิ่งที่จะทำต่อ" value={text} onChange={(e) => setText(e.target.value)} placeholder="จะทำอะไรต่อ เช่น โทรถามผลอนุมัติ PO" className={cn('field h-10', canUseAi && 'pr-24')} />
          {canUseAi && (
            <button type="button" onClick={suggest} disabled={Boolean(busy)} className="absolute right-1.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-ink hover:bg-brand-soft">
              {busy === 'ai' ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} ให้ AI คิด
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="seg">
            {CHIPS.map(([days, label]) => <button key={days} type="button" aria-pressed={date === inDays(days)} onClick={() => setDate(inDays(days))}>{label}</button>)}
          </div>
          <input type="date" aria-label="วันที่ทำ" min={toISODate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} className="field h-9 w-auto text-[13px]" />
          <Button type="submit" size="sm" className="ml-auto" disabled={!text.trim() || !date || Boolean(busy)}>{busy === 'save' && <Loader2 size={14} className="animate-spin" />} บันทึก</Button>
        </div>
        {pending.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
            <input type="checkbox" checked={closeOld} onChange={(e) => setCloseOld(e.target.checked)} className="accent-brand" /> นัดเดิม {pending.length} รายการทำเสร็จแล้ว
          </label>
        )}
      </form>
    </section>
  );
}
