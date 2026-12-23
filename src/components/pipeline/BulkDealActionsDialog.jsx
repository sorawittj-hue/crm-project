import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { formatFullCurrency } from '../../lib/formatters';
import { BULK_CLOSED_STAGES, isBulkPayloadValid } from '../../utils/bulkDealUpdates';
import { addDays, toISODate } from '../../utils/workQueue';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import { LOST_REASON_OPTIONS } from './closeReasons';

const ACTIONS = {
  lost: { title: 'ปิดดีลที่เลือกเป็นปิดไม่ได้', hint: 'เหมาะกับใบเสนอราคาเก่าที่ลูกค้าไม่ตอบแล้ว ดีลจะออกจากบอร์ดไปอยู่ในรายงาน', confirm: 'ปิดดีล' },
  reschedule: { title: 'เลื่อนวันปิด', hint: 'ใช้กับดีลที่ยังมีโอกาส แต่ลูกค้าขอเวลา', confirm: 'เลื่อนวันปิด', chips: [[7, '+7 วัน'], [14, '+14 วัน'], [30, '+30 วัน'], [60, '+60 วัน']] },
  next_step: { title: 'ตั้งขั้นตอนถัดไป', hint: 'ทุกดีลที่เลือกได้ขั้นตอนเดียวกัน และจะเตือนในหน้าวันนี้เมื่อถึงวัน', confirm: 'บันทึก', chips: [[1, 'พรุ่งนี้'], [3, '3 วัน'], [7, '7 วัน'], [14, '14 วัน']] },
};
const inDays = (days) => toISODate(addDays(new Date(), days));

function BulkForm({ action, deals, onClose, onConfirm, progress }) {
  const meta = ACTIONS[action];
  const [form, setForm] = useState(() => ({ lostReason: '', note: '', text: '', date: inDays(action === 'next_step' ? 3 : 14) }));
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const open = deals.filter((d) => !BULK_CLOSED_STAGES.includes(d.stage));
  const skipped = deals.length - open.length;
  const payload = action === 'lost' ? { lostReason: form.lostReason, note: form.note } : action === 'reschedule' ? { date: form.date } : { text: form.text, date: form.date };

  return (
    <>
      <DialogTitle>{meta.title}</DialogTitle>
      <DialogDescription className="mt-1">
        {open.length} ดีล รวม {formatFullCurrency(open.reduce((s, d) => s + (Number(d.value) || 0), 0))}{skipped > 0 && ` · ข้าม ${skipped} ดีลที่ปิดไปแล้ว`}
      </DialogDescription>
      <form onSubmit={(e) => { e.preventDefault(); if (isBulkPayloadValid(action, payload)) onConfirm(payload); }} className="mt-5 space-y-4">
        <p className="text-sm text-ink-2">{meta.hint}</p>
        {action === 'lost' && (
          <>
            <Field as="select" label="เหตุผล" required value={form.lostReason} onChange={set('lostReason')}>
              <option value="">เลือกเหตุผล</option>
              {LOST_REASON_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Field>
            <Field label="รายละเอียด (ไม่บังคับ)" value={form.note} onChange={set('note')} />
          </>
        )}
        {action === 'next_step' && <Field label="จะทำอะไรต่อ" required autoFocus placeholder="เช่น โทรถามผลใบเสนอราคา" value={form.text} onChange={set('text')} />}
        {meta.chips && (
          <div className="space-y-2">
            <Field label={action === 'reschedule' ? 'วันปิดใหม่' : 'วันที่ทำ'} type="date" required value={form.date} onChange={set('date')} />
            <div className="seg">{meta.chips.map(([days, label]) => <button key={days} type="button" aria-pressed={form.date === inDays(days)} onClick={() => setForm((f) => ({ ...f, date: inDays(days) }))}>{label}</button>)}</div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={Boolean(progress)} onClick={onClose}>ยกเลิก</Button>
          <Button type="submit" variant={action === 'lost' ? 'destructive' : 'default'} disabled={Boolean(progress) || !open.length}>
            {progress ? <><Loader2 size={15} className="animate-spin" /> บันทึกแล้ว {progress.done}/{progress.total}</> : `${meta.confirm} ${open.length} ดีล`}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

/** Collects the input for one bulk action. Closed deals in the selection are left untouched. */
export default function BulkDealActionsDialog({ action, open, onClose, progress, ...form }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && !progress && onClose?.()}>
      <DialogContent className="p-5 md:p-6">
        {ACTIONS[action] && <BulkForm key={`${action}-${open}`} action={action} onClose={onClose} progress={progress} {...form} />}
      </DialogContent>
    </Dialog>
  );
}
