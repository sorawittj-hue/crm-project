import { useState } from 'react';
import { cn } from '../../lib/utils';
import { toISODate } from '../../utils/workQueue';
import { Button } from '../ui/Button';
import ConfettiFX from '../ui/ConfettiFX';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import { LOST_REASON_OPTIONS } from './closeReasons';

const WIN_REASONS = ['ราคาดีกว่าคู่แข่ง', 'ความสัมพันธ์ที่ดีกับลูกค้า', 'ตอบเร็วและเป็นมืออาชีพ', 'สินค้าตรงความต้องการ', 'สาธิตสินค้าแล้วถูกใจ'];

function CloseForm({ isWon, onClose, onConfirm }) {
  const options = isWon ? WIN_REASONS.map((r) => ({ value: r, label: r })) : LOST_REASON_OPTIONS;
  const [picked, setPicked] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [missing, setMissing] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (!picked) return setMissing(true);
    const label = options.find((o) => o.value === picked).label;
    const reason = note.trim() ? `${label}: ${note.trim()}` : label;
    return onConfirm(reason, date, isWon ? null : picked);
  };

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-ink-2">{isWon ? 'ชนะเพราะอะไร' : 'เสียดีลเพราะอะไร'}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={picked === o.value}
              onClick={() => { setPicked(o.value); setMissing(false); }}
              className={cn('h-9 rounded-lg border px-3 text-[13px] transition-colors', picked === o.value ? 'border-brand-ink bg-brand-soft font-medium text-ink' : 'border-line-strong text-ink hover:bg-sunken')}
            >
              {o.label}
            </button>
          ))}
        </div>
        {missing && <p role="alert" className="mt-2 text-xs text-bad">เลือกเหตุผลหนึ่งข้อ รายงานจะได้สรุปได้</p>}
      </fieldset>
      <Field as="textarea" rows={2} label="รายละเอียด (ไม่บังคับ)" value={note} onChange={(e) => setNote(e.target.value)} />
      <Field label="วันที่ปิด" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" variant={isWon ? 'emerald' : 'destructive'}>{isWon ? 'บันทึกว่าปิดได้' : 'บันทึกว่าปิดไม่ได้'}</Button>
      </DialogFooter>
    </form>
  );
}

/** Asks why a deal was won or lost. Calls onConfirm(reason, closeDate, lostReason). */
export default function WinLossModal({ open, targetStage, onClose, onConfirm }) {
  const isWon = targetStage === 'won';
  const [wins, setWins] = useState(0);
  const confirm = (...answer) => {
    if (isWon) setWins((n) => n + 1);
    onConfirm(...answer);
  };
  return (
    <>
      {wins > 0 && <ConfettiFX key={wins} />}
      <Dialog open={open} onOpenChange={(v) => !v && onClose?.()}>
        <DialogContent className="p-5 md:p-6">
          <DialogTitle>{isWon ? 'ปิดดีลได้' : 'ปิดดีลไม่ได้'}</DialogTitle>
          <DialogDescription className="mt-1">เหตุผลจะรวมอยู่ในหน้ารายงาน</DialogDescription>
          {open && <CloseForm key={targetStage} isWon={isWon} onClose={onClose} onConfirm={confirm} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
