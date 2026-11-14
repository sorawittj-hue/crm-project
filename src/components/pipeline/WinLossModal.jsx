import { useState } from 'react';
import { motion } from 'framer-motion';
import { ThumbsUp, ThumbsDown, Trophy, XCircle, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/Textarea';
import { cn } from '../../lib/utils';
import ConfettiFX from '../ui/ConfettiFX';

const WIN_PRESETS = [
  'ราคาดีกว่าคู่แข่ง',
  'ความสัมพันธ์ที่ดีกับลูกค้า',
  'ตอบสนองเร็วและเป็นมืออาชีพ',
  'สินค้า/บริการตรงความต้องการ',
  'Demo โดนใจ',
];

const LOSS_PRESETS = [
  'งบประมาณไม่พอ',
  'เลือกเจ้าอื่น / คู่แข่งราคาถูกกว่า',
  'ยกเลิก/เลื่อนโปรเจกต์',
  'ติดต่อไม่ได้ / ไม่มีการตอบรับ',
  'ข้อกำหนดเงื่อนไขไม่ตรงกัน',
];

/**
 * WinLossModal — shared modal for capturing win/loss reason when closing a deal.
 */
export default function WinLossModal({ open, targetStage, onClose, onConfirm }) {
  const getTodayLocalDate = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };

  const [reason, setReason] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [closeDate, setCloseDate] = useState(getTodayLocalDate());
  const [touched, setTouched] = useState(false);

  const isWon = targetStage === 'won';
  const tooShort = reason.trim().length < 5;
  const presets = isWon ? WIN_PRESETS : LOSS_PRESETS;

  const handleOpenChange = (val) => {
    if (!val) {
      setReason('');
      setLostReason('');
      setTouched(false);
      setCloseDate(getTodayLocalDate());
      onClose?.();
    }
  };

  const handleConfirm = () => {
    setTouched(true);
    if (isWon) {
      if (tooShort) return;
    } else {
      if (tooShort || !lostReason) return;
    }
    onConfirm?.(reason.trim(), closeDate, isWon ? null : lostReason);
    setReason('');
    setLostReason('');
    setTouched(false);
    setCloseDate(getTodayLocalDate());
  };

  const handlePreset = (preset) => {
    setReason(prev => prev ? `${prev}, ${preset}` : preset);
    if (!isWon) {
      if (preset === 'งบประมาณไม่พอ') setLostReason('budget');
      else if (preset === 'เลือกเจ้าอื่น / คู่แข่งราคาถูกกว่า') setLostReason('คู่แข่ง');
      else if (preset === 'ยกเลิก/เลื่อนโปรเจกต์') setLostReason('cancelled');
      else if (preset === 'ติดต่อไม่ได้ / ไม่มีการตอบรับ') setLostReason('no_response');
    }
  };

  return (
    <>
      {open && isWon && <ConfettiFX key="confetti" />}
      <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden border-0 shadow-2xl">
        {/* Gradient Header */}
        <div className={cn(
          'px-8 pt-8 pb-6 text-white',
          isWon
            ? 'bg-gradient-to-br from-[#222326] via-[#27282C] to-emerald-900'
            : 'bg-gradient-to-br from-rose-600 to-rose-800'
        )}>
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 12, stiffness: 200, delay: 0.05 }}
            className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-4"
          >
            {isWon ? <Trophy size={28} className="text-yellow-200" /> : <XCircle size={28} />}
          </motion.div>

          <h2 className="text-2xl font-black tracking-tight leading-tight">
            {isWon ? '🎉 ยินดีด้วย! ปิดดีลสำเร็จ' : 'บันทึกดีลไม่สำเร็จ'}
          </h2>
          <p className={cn('text-sm mt-1.5 leading-relaxed', isWon ? 'text-emerald-100' : 'text-rose-100')}>
            ระบุเหตุผลเพื่อช่วยวิเคราะห์และพัฒนากลยุทธ์การขาย
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Preset Chips */}
          <div>
            <div className="flex items-center gap-1.5 mb-2.5">
              <Sparkles size={12} className="text-[#FACC15]" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">เลือกเหตุผลด่วน</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePreset(p)}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-semibold border transition-all hover:scale-105',
                    isWon
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Lost Reason Dropdown */}
          {!isWon && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                หมวดหมู่เหตุผลที่เสียดีล <span className="text-rose-400">*</span>
              </label>
              <select
                value={lostReason}
                onChange={(e) => setLostReason(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:border-rose-400 focus:bg-white outline-none transition-all cursor-pointer"
                required
              >
                <option value="">— เลือกหมวดหมู่ —</option>
                <option value="ราคา">ราคา (Price)</option>
                <option value="คู่แข่ง">คู่แข่ง (Competitor)</option>
                <option value="timing">Timing</option>
                <option value="cancelled">ยกเลิก/เลื่อน (Cancelled)</option>
                <option value="no_response">ติดต่อไม่ได้ (No Response)</option>
                <option value="budget">งบประมาณ (Budget)</option>
                <option value="อื่นๆ">อื่นๆ (Other)</option>
              </select>
              {touched && !lostReason && (
                <p className="text-xs text-rose-500 font-medium">
                  กรุณาเลือกหมวดหมู่เหตุผลที่เสียดีล
                </p>
              )}
            </div>
          )}

          {/* Reason textarea */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              เหตุผล <span className="text-rose-400">*</span>
            </label>
            <Textarea
              placeholder={
                isWon
                  ? 'คลิกด่วนด้านบน หรือพิมพ์รายละเอียดเพิ่มเติม...'
                  : 'คลิกด่วนด้านบน หรือพิมพ์รายละเอียดเพิ่มเติม...'
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-[90px] rounded-xl bg-slate-50 border-slate-200 resize-none p-4 text-sm"
              autoFocus
            />
            {touched && tooShort && (
              <p className="text-xs text-rose-500 font-medium">
                กรุณาระบุให้ชัดเจนขึ้น (อย่างน้อย 5 ตัวอักษร)
              </p>
            )}
          </div>

          {/* Close Date */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              วันที่ปิดดีล <span className="text-rose-400">*</span>
            </label>
            <input
              type="date"
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-white dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 text-sm font-semibold text-[#18181A] dark:text-white focus:border-[#222326] dark:focus:border-[#FACC15] outline-none transition-all"
              required
            />
          </div>

          <DialogFooter className="mt-2 flex gap-3">
            <Button
              variant="ghost"
              className="flex-1 rounded-xl h-11 text-sm text-slate-500 border border-slate-200 hover:bg-slate-50"
              onClick={() => handleOpenChange(false)}
            >
              ยกเลิก
            </Button>
            <Button
              className={cn(
                'flex-1 rounded-xl h-11 text-sm font-bold text-white border-0 shadow-md',
                isWon
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                  : 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/20'
              )}
              onClick={handleConfirm}
            >
              {isWon ? (
                <><ThumbsUp size={14} className="mr-2" />ยืนยันปิดได้</>
              ) : (
                <><ThumbsDown size={14} className="mr-2" />ยืนยันปิดไม่ได้</>
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
