import { useState } from 'react';
import { useInFile } from '../../hooks/useInFile';
import { cn, focusDialogItself } from '../../lib/utils';
import { isPastMonth, toISODate } from '../../utils/workQueue';
import InFileField from '../sales/InFileField';
import { Button } from '../ui/Button';
import ConfettiFX from '../ui/ConfettiFX';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import MoneyInput from '../ui/MoneyInput';
import { LOST_REASON_OPTIONS } from './closeReasons';

const WIN_REASONS = ['ราคาดีกว่าคู่แข่ง', 'ความสัมพันธ์ที่ดีกับลูกค้า', 'ตอบเร็วและเป็นมืออาชีพ', 'สินค้าตรงความต้องการ', 'สาธิตสินค้าแล้วถูกใจ'];

function CloseForm({ isWon, deal, onClose, onConfirm }) {
  const options = isWon ? WIN_REASONS.map((r) => ({ value: r, label: r })) : LOST_REASON_OPTIONS;
  const [picked, setPicked] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [value, setValue] = useState(() => String(Number(deal?.value) || ''));
  const { waiting, field } = useInFile(isPastMonth(date));
  const [missing, setMissing] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (!picked) return setMissing(true);
    const label = options.find((o) => o.value === picked).label;
    const reason = note.trim() ? `${label}: ${note.trim()}` : label;
    return onConfirm(isWon ? { reason, closeDate: date, value: Math.max(0, Number(value) || 0), waiting } : { reason, closeDate: date, lostReason: picked });
  };

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      {isWon && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="ยอดที่ขายได้จริง (บาท)" as={MoneyInput} required value={value} onChange={(e) => setValue(e.target.value)} />
          <Field label="วันที่ปิด" type="date" required max={toISODate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      )}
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
      {isWon ? <InFileField {...field} /> : <Field label="วันที่ปิด" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" variant={isWon ? 'emerald' : 'destructive'}>{isWon ? 'บันทึกว่าปิดได้' : 'บันทึกว่าปิดไม่ได้'}</Button>
      </DialogFooter>
    </form>
  );
}

/** Asks how a deal ended. Calls onConfirm with what buildCloseUpdates needs. */
export default function WinLossModal({ open, targetStage, deal, onClose, onConfirm }) {
  const isWon = targetStage === 'won';
  const [wins, setWins] = useState(0);
  const confirm = (answer) => {
    if (isWon) setWins((n) => n + 1);
    onConfirm(answer);
  };
  return (
    <>
      {wins > 0 && <ConfettiFX key={wins} />}
      <Dialog open={open} onOpenChange={(v) => !v && onClose?.()}>
        <DialogContent className="p-5 md:p-6" onOpenAutoFocus={focusDialogItself}>
          <DialogTitle>{isWon ? 'ปิดดีลได้' : 'ปิดดีลไม่ได้'}</DialogTitle>
          <DialogDescription className="mt-1">{deal ? [deal.company, deal.title].filter(Boolean).join(' · ') : 'เหตุผลจะรวมอยู่ในหน้ารายงาน'}</DialogDescription>
          {open && <CloseForm key={targetStage} isWon={isWon} deal={deal} onClose={onClose} onConfirm={confirm} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
