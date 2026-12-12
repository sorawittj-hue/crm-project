import { useEffect, useMemo, useState } from 'react';
import { XCircle, CalendarClock, ListChecks, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';
import { formatFullCurrency as formatCurrency } from '../../lib/formatters';
import { LOST_REASON_OPTIONS } from './closeReasons';
import { BULK_CLOSED_STAGES, isBulkPayloadValid } from '../../utils/bulkDealUpdates';

const ACTION_META = {
  lost: {
    title: 'ปิดดีลที่เลือกเป็น lost',
    hint: 'เหมาะกับใบเสนอราคาเก่าที่ลูกค้าไม่ตอบแล้ว ดีลจะหายจากบอร์ดและไปอยู่ในรายงาน lost',
    icon: XCircle,
    confirm: 'ปิดเป็น lost',
    tone: 'bg-rose-600 hover:bg-rose-700',
  },
  reschedule: {
    title: 'เลื่อนวันคาดว่าจะปิด',
    hint: 'ใช้กับดีลที่ยังมีโอกาส แต่ลูกค้าขอเวลา',
    icon: CalendarClock,
    confirm: 'เลื่อนวันปิด',
    tone: 'bg-[#222326] hover:bg-black dark:bg-[#FACC15] dark:text-[#18181A]',
  },
  next_step: {
    title: 'ตั้งขั้นตอนถัดไปให้ทุกดีลที่เลือก',
    hint: 'ทุกดีลจะได้ next step เดียวกัน และนัดติดตามในวันที่เลือก หน้าแรกจะเตือนเมื่อถึงวัน',
    icon: ListChecks,
    confirm: 'บันทึกขั้นตอนถัดไป',
    tone: 'bg-[#222326] hover:bg-black dark:bg-[#FACC15] dark:text-[#18181A]',
  },
};

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const RESCHEDULE_CHIPS = [
  { label: '+7 วัน', days: 7 },
  { label: '+14 วัน', days: 14 },
  { label: '+30 วัน', days: 30 },
  { label: '+60 วัน', days: 60 },
];

const NEXT_STEP_CHIPS = [
  { label: 'พรุ่งนี้', days: 1 },
  { label: '3 วัน', days: 3 },
  { label: '7 วัน', days: 7 },
  { label: '14 วัน', days: 14 },
];

const fieldClass =
  'w-full h-11 px-3 rounded-xl bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 text-sm font-semibold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15] outline-none transition-all';

const labelClass = 'text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider';

function Chips({ chips, value, onPick }) {
  return (
    <div className="flex flex-wrap gap-2">
      {chips.map((c) => {
        const iso = addDaysISO(c.days);
        return (
          <button
            key={c.label}
            type="button"
            onClick={() => onPick(iso)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer',
              value === iso
                ? 'bg-[#222326] text-white border-[#222326] dark:bg-[#FACC15] dark:text-[#18181A] dark:border-[#FACC15]'
                : 'bg-white dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10 text-[#18181A] dark:text-white hover:border-[#222326]',
            )}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Collects the input for one bulk action and confirms it.
 * Closed (won/lost) deals in the selection are left untouched and counted.
 */
export default function BulkDealActionsDialog({ action, deals = [], open, onClose, onConfirm, progress }) {
  const meta = ACTION_META[action] || ACTION_META.next_step;
  const Icon = meta.icon;

  const [lostReason, setLostReason] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(addDaysISO(14));
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLostReason('');
    setNote('');
    setText('');
    setTouched(false);
    setDate(addDaysISO(action === 'next_step' ? 3 : 14));
  }, [open, action]);

  const { openDeals, skipped, totalValue } = useMemo(() => {
    const openList = deals.filter((d) => !BULK_CLOSED_STAGES.includes(d.stage));
    return {
      openDeals: openList,
      skipped: deals.length - openList.length,
      totalValue: openList.reduce((s, d) => s + (Number(d.value) || 0), 0),
    };
  }, [deals]);

  const payload =
    action === 'lost' ? { lostReason, note } : action === 'reschedule' ? { date } : { text, date };
  const valid = isBulkPayloadValid(action, payload);
  const busy = !!progress;

  const handleConfirm = () => {
    setTouched(true);
    if (!valid || busy || !openDeals.length) return;
    onConfirm?.(payload);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !busy) onClose?.(); }}>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        <div className="px-6 pt-6 pb-4 border-b border-black/[0.06] dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className={cn('w-10 h-10 rounded-2xl flex items-center justify-center text-white', action === 'lost' ? 'bg-rose-600' : 'bg-[#222326] dark:bg-[#FACC15] dark:text-[#18181A]')}>
              <Icon size={18} />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#18181A] dark:text-white leading-tight">{meta.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {openDeals.length} ดีล · {formatCurrency(totalValue)}
                {skipped > 0 && ` · ข้าม ${skipped} ดีลที่ปิดไปแล้ว`}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">{meta.hint}</p>
        </div>

        <div className="p-6 space-y-4">
          {action === 'lost' && (
            <>
              <div className="space-y-1.5">
                <label className={labelClass} htmlFor="bulk-lost-reason">
                  เหตุผลที่เสียดีล <span className="text-rose-400">*</span>
                </label>
                <select
                  id="bulk-lost-reason"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  className={cn(fieldClass, 'cursor-pointer')}
                >
                  <option value="">— เลือกเหตุผล —</option>
                  {LOST_REASON_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {touched && !lostReason && (
                  <p className="text-xs text-rose-500 font-medium">เลือกเหตุผลก่อน เพื่อให้รายงาน lost ยังใช้ได้</p>
                )}
              </div>
              <div className="space-y-1.5">
                <label className={labelClass} htmlFor="bulk-lost-note">รายละเอียด (ไม่บังคับ)</label>
                <input
                  id="bulk-lost-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น ใบเสนอราคาเก่า ลูกค้าไม่ตอบกลับ"
                  className={fieldClass}
                />
              </div>
            </>
          )}

          {action === 'next_step' && (
            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="bulk-next-step">
                ขั้นตอนถัดไป <span className="text-rose-400">*</span>
              </label>
              <input
                id="bulk-next-step"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleConfirm(); }}
                placeholder="เช่น โทรถามผลใบเสนอราคา"
                className={fieldClass}
                autoFocus
              />
              {touched && !text.trim() && (
                <p className="text-xs text-rose-500 font-medium">พิมพ์สิ่งที่จะทำต่อก่อน</p>
              )}
            </div>
          )}

          {(action === 'reschedule' || action === 'next_step') && (
            <div className="space-y-2">
              <span className={labelClass}>{action === 'reschedule' ? 'วันคาดว่าจะปิดใหม่' : 'วันที่จะติดตาม'}</span>
              <Chips chips={action === 'reschedule' ? RESCHEDULE_CHIPS : NEXT_STEP_CHIPS} value={date} onPick={setDate} />
              <input
                type="date"
                aria-label="เลือกวันที่"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={fieldClass}
              />
            </div>
          )}

          {busy && (
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Loader2 size={14} className="animate-spin" />
              กำลังบันทึก {progress.done}/{progress.total} ดีล
            </div>
          )}

          <DialogFooter className="mt-2 flex gap-3">
            <Button
              variant="ghost"
              disabled={busy}
              className="flex-1 rounded-xl h-11 text-sm text-slate-500 border border-slate-200 dark:border-white/10"
              onClick={() => onClose?.()}
            >
              ยกเลิก
            </Button>
            <Button
              disabled={busy || !openDeals.length}
              className={cn('flex-1 rounded-xl h-11 text-sm font-bold text-white border-0', meta.tone)}
              onClick={handleConfirm}
            >
              {meta.confirm} ({openDeals.length})
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
