import { useMemo, useState } from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useDeals } from '../../hooks/useDeals';
import { useMonthlySales } from '../../hooks/useSales';
import { useSubscription } from '../../hooks/useSubscription';
import { useMyProfile } from '../../hooks/useUserProfiles';
import { formatCurrency, formatFullCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { canFollowFile, linkSheetFile, pickSheetFile, readSheetFile, sheetProblem } from '../../services/sheetFile';
import { useAppStore } from '../../store/useAppStore';
import { guessPerson, sheetMonths } from '../../utils/salesSheet';
import { buildYearSales } from '../../utils/yearSales';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';
import { useToast } from '../ui/Toast';

const signed = (value) => `${value > 0 ? '+' : '−'}${formatFullCurrency(Math.abs(value))}`;

function PickStep({ onPicked, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const follow = canFollowFile();

  const run = async (read) => {
    setBusy(true);
    setError('');
    try {
      const picked = await read();
      if (picked) return onPicked(picked);
    } catch (err) {
      console.warn('Sales file not read:', err);
      setError(sheetProblem(err));
    }
    return setBusy(false);
  };

  return (
    <>
      <DialogTitle>เชื่อมไฟล์ยอดขาย Excel</DialogTitle>
      <DialogDescription className="mt-1">แอพอ่านไฟล์อย่างเดียว แก้หรือบันทึกทับไฟล์ไม่ได้</DialogDescription>
      <ul className="mt-5 list-disc space-y-1.5 rounded-xl bg-sunken py-3.5 pl-9 pr-4 text-sm text-ink-2">
        {follow ? (
          <>
            <li>เลือกไฟล์ในโฟลเดอร์ OneDrive ของคอมเครื่องนี้ ไม่ใช่ไฟล์ที่ดาวน์โหลดมา ยอดจะได้อัปเดตตามไฟล์จริง</li>
            <li>ระหว่างที่เปิดแอพบนเครื่องนี้ แอพจะเช็คยอดใหม่ให้ทุกนาที</li>
            <li>เครื่องอื่นและมือถือจะเห็นยอดที่อ่านไว้ล่าสุด</li>
          </>
        ) : (
          <>
            <li>เบราว์เซอร์นี้อ่านได้ครั้งละไฟล์ ถ้ายอดเปลี่ยนต้องเลือกไฟล์ใหม่เอง</li>
            <li>ถ้าอยากให้อัปเดตเอง ให้เชื่อมจาก Chrome หรือ Edge บนคอมที่มีไฟล์</li>
          </>
        )}
        <li>ยอดในไฟล์จะถูกเก็บในบัญชีของคุณในแอพนี้</li>
      </ul>
      {error && <p role="alert" className="mt-3 text-[13px] text-bad">{error}</p>}
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>ยกเลิก</Button>
        {follow ? (
          <Button onClick={() => run(pickSheetFile)} disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />} เลือกไฟล์
          </Button>
        ) : (
          <label className={cn('inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-on-brand hover:bg-brand-hover focus-within:outline focus-within:outline-2 focus-within:outline-brand-ink', busy && 'pointer-events-none opacity-50')}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />} เลือกไฟล์
            <input
              type="file" accept=".xlsx" className="sr-only" disabled={busy}
              onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) run(() => readSheetFile(file)); }}
            />
          </label>
        )}
      </DialogFooter>
    </>
  );
}

function ReviewStep({ picked, onClose, onDone }) {
  const { figures, file } = picked;
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const { isAdmin } = useSubscription();
  const { data: deals = [] } = useDeals();
  const { data: records = [], isLoading } = useMonthlySales(figures.year);
  const monthlyTarget = useAppStore((s) => s.monthlyTarget);
  const { success, error } = useToast();
  const [chosen, setChosen] = useState(null);
  const [useTargets, setUseTargets] = useState(true);
  const [busy, setBusy] = useState(false);

  const now = new Date();
  const known = useMemo(() => buildYearSales({ deals, records, year: figures.year, now: new Date() }), [deals, records, figures.year]);
  const me = chosen ?? guessPerson(figures.people, known.map((m) => m.amount), profile?.full_name);
  const months = sheetMonths({ ...figures, me, everyone: true, useTargets: true }, 'mine');
  const rows = known.map((m, i) => ({ ...m, file: months[i].amount })).filter((m) => m.file !== null || m.amount > 0);
  const total = (key) => rows.reduce((sum, m) => sum + (m[key] ?? m.amount), 0);
  const different = rows.filter((m) => m.file !== null && Math.abs(m.file - m.amount) >= 1).length;
  const at = figures.year === now.getFullYear() ? now.getMonth() : 11;
  const appTarget = Number(profile?.personal_target) || monthlyTarget;

  const save = async () => {
    setBusy(true);
    try {
      await linkSheetFile(user.id, picked, { me, everyone: isAdmin, useTargets });
      success('ใช้ยอดจากไฟล์แล้ว');
      onDone();
    } catch (err) {
      console.error('Sales file not linked:', err);
      error('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
      setBusy(false);
    }
  };

  if (isLoading) return <Loader2 className="mx-auto my-16 animate-spin text-ink-3" size={22} />;
  return (
    <>
      <DialogTitle className="pr-8">ตรวจยอดก่อนใช้</DialogTitle>
      <DialogDescription className="mt-1 break-words">{file.name} ปี {figures.year + 543}</DialogDescription>

      <Field as="select" className="mt-5" label="คุณคือคนไหนในไฟล์" value={me} onChange={(e) => setChosen(Number(e.target.value))}>
        {figures.people.map((p, i) => <option key={i} value={i}>{p.name}</option>)}
      </Field>

      <p className="mt-5 text-sm font-medium text-ink">
        {different ? `ยอดไม่ตรงกัน ${different} เดือน แอพจะใช้ตัวเลขจากไฟล์` : 'ยอดในไฟล์ตรงกับในแอพทุกเดือน'}
      </p>
      <div className="mt-2 max-h-[38dvh] overflow-auto rounded-xl border border-line">
        <table className="w-full text-[13px]">
          <thead className="sticky top-0 bg-surface">
            <tr className="border-b border-line">
              <th className="px-3 py-2">เดือน</th>
              <th className="px-3 py-2 !text-right">ในแอพ</th>
              <th className="px-3 py-2 !text-right">ในไฟล์</th>
              <th className="px-3 py-2 !text-right max-sm:hidden">ต่างกัน</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {rows.map((m) => {
              const gap = m.file === null ? 0 : m.file - m.amount;
              const differs = Math.abs(gap) >= 1;
              return (
                <tr key={m.month}>
                  <td className="px-3 py-1.5 text-ink">{m.short}</td>
                  <td className="px-3 py-1.5 text-right text-ink-2">{formatFullCurrency(m.amount)}</td>
                  <td className={cn('px-3 py-1.5 text-right', differs ? 'font-semibold text-ink' : 'text-ink-2')}>{m.file === null ? 'ยังไม่กรอก' : formatFullCurrency(m.file)}</td>
                  <td className={cn('px-3 py-1.5 text-right max-sm:hidden', gap > 0 ? 'text-good' : 'text-bad')}>{differs && signed(gap)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-strong font-semibold tabular-nums text-ink">
              <td className="px-3 py-2">รวม</td>
              <td className="px-3 py-2 text-right">{formatFullCurrency(total('amount'))}</td>
              <td className="px-3 py-2 text-right">{formatFullCurrency(total('file'))}</td>
              <td className="max-sm:hidden" />
            </tr>
          </tfoot>
        </table>
      </div>

      <label className="mt-4 flex items-start gap-2.5 text-sm text-ink">
        <input type="checkbox" className="mt-1 accent-brand" checked={useTargets} onChange={(e) => setUseTargets(e.target.checked)} />
        <span>ใช้เป้ารายเดือนจากไฟล์ {formatCurrency(months[at].target)}{appTarget > 0 && Math.round(appTarget) !== Math.round(months[at].target) && <span className="text-ink-3"> แทนเป้าในแอพ {formatCurrency(appTarget)}</span>}</span>
      </label>
      <p className="mt-3 text-[13px] text-ink-3">
        ตัวเลขเดิมในแอพไม่ถูกลบ เลิกใช้ไฟล์เมื่อไรก็กลับมาเหมือนเดิม
        {figures.people.length > 1 && (isAdmin ? ' ยอดของคนอื่นในไฟล์จะเห็นเฉพาะบัญชีคุณ' : ' แอพจะเก็บเฉพาะยอดของคุณ')}
      </p>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button onClick={save} disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} ใช้ยอดจากไฟล์นี้</Button>
      </DialogFooter>
    </>
  );
}

/** Pick the sales workbook, compare it with what the app has now, then start using it. */
export default function SheetLinkDialog({ open, onOpenChange, onLinked }) {
  const [picked, setPicked] = useState(null);
  const change = (next) => {
    if (!next) setPicked(null);
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={change} className="max-w-lg">
      <DialogContent className="p-5 md:p-6">
        {picked
          ? <ReviewStep picked={picked} onClose={() => change(false)} onDone={() => { onLinked?.(picked.figures.year); change(false); }} />
          : <PickStep onPicked={setPicked} onClose={() => change(false)} />}
      </DialogContent>
    </Dialog>
  );
}
