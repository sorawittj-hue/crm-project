import { useState } from 'react';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { useDealWorkflow } from '../../hooks/useDealWorkflow';
import { useSettleSheet, useSheetWork } from '../../hooks/useSheetCheck';
import { formatFullCurrency, formatThaiDate } from '../../lib/formatters';
import { useSheetFile } from '../../services/sheetFile';
import { monthName, sumValue } from '../../utils/sheetCheck';
import QuickWinModal from '../pipeline/QuickWinModal';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import SheetPickDialog from './SheetPickDialog';

const plain = (value) => String(Math.round(value * 100) / 100);
const baht = (value) => Number(plain(value)).toLocaleString('th-TH');

function CopyNumber({ value }) {
  const [copied, setCopied] = useState(false);
  const { error } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain(value));
      setCopied(true);
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };
  return (
    <Button variant="outline" size="sm" onClick={copy} aria-label={`คัดลอกเลข ${baht(value)}`}>
      {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
    </Button>
  );
}

/** The file changed and no deal explains it yet. */
function Unexplained({ month, onPick }) {
  const { guard } = useDealWorkflow();
  const settle = useSettleSheet();
  const grew = month.unexplained > 0;
  const accept = () => guard(() => settle.mutate({ month }));
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-sm font-medium text-ink">
          ยอดเดือน{monthName(month.month)}ในไฟล์{grew ? 'เพิ่มขึ้น' : 'ลดลง'} {formatFullCurrency(Math.abs(month.unexplained))}
        </p>
        <p className="text-[13px] text-ink-3">{grew ? 'ยังไม่รู้ว่ามาจากดีลไหน' : 'ถ้าลูกค้ายกเลิก อย่าลืมแก้ดีลในแอพด้วย'}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={settle.isPending} onClick={accept}>{grew ? 'นับเป็นยอดอื่น' : 'รับทราบ'}</Button>
        {grew && <Button size="sm" onClick={() => guard(() => onPick(month))}>เลือกดีล</Button>}
      </div>
    </div>
  );
}

/** Won deals that still have to be typed into the file, and the exact number to type. */
function Waiting({ month, follows }) {
  const { updateDeal } = useDealWorkflow();
  const next = month.file + month.waitingTotal;
  return (
    <div className="px-4 py-4">
      <p className="text-sm font-medium text-ink">
        รอลงไฟล์ {month.waiting.length} ดีล {formatFullCurrency(month.waitingTotal)}
      </p>
      {month.unexplained ? (
        <p className="text-[13px] text-ink-3">จัดการยอดที่เปลี่ยนด้านบนก่อน แล้วแอพจะบอกเลขที่ต้องพิมพ์</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-tint px-4 py-3">
            <p className="min-w-0 flex-1 basis-52 text-[13px] text-ink-2">
              ในไฟล์ ช่อง “ยอด {month.person}” เดือน{monthName(month.month)}
              <span className="block">แก้จาก <span className="tabular-nums">{baht(month.file)}</span> เป็น</span>
            </p>
            <p className="number-display text-2xl text-ink">{baht(next)}</p>
            <CopyNumber key={next} value={next} />
          </div>
          <p className="mt-2 text-[13px] text-ink-3">{follows ? 'บันทึกไฟล์แล้ว แอพจะเปลี่ยนเป็นลงไฟล์แล้วให้เองใน 1 นาที' : 'แอพจะเช็กให้เองเมื่อเปิดในเครื่องที่เชื่อมไฟล์'}</p>
        </>
      )}
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {month.waiting.map((deal) => (
          <li key={deal.id} className="flex items-center gap-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-ink">{deal.company || deal.title}</span>
              <span className="block truncate text-[13px] text-ink-3">{[deal.company && deal.title, `ปิด ${formatThaiDate(deal.actual_close_date)}`].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="font-medium tabular-nums text-ink">{formatFullCurrency(deal.value)}</span>
            {!month.unexplained && <button type="button" className="shrink-0 text-[13px] link" onClick={() => updateDeal(deal.id, { sheet_pending: false })?.catch(() => {})}>อยู่ในไฟล์แล้ว</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What is left to do so that won deals and the linked file say the same. */
export default function SheetWork() {
  const work = useSheetWork();
  const follows = useSheetFile((s) => s.status === 'ready');
  const [picking, setPicking] = useState(null);
  const [adding, setAdding] = useState(null);
  if (!work.linked) return null;

  return (
    <section className="card divide-y divide-line" aria-label="ดีลกับไฟล์ Excel">
      {work.months.length + work.early.length === 0 && (
        <p className="flex items-center gap-2 px-4 py-3 text-[13px] text-ink-2"><CheckCircle2 size={16} className="shrink-0 text-good" /> ดีลที่ปิดได้ลงไฟล์ครบแล้ว ปิดดีลเมื่อไร เลขที่ต้องพิมพ์จะขึ้นตรงนี้</p>
      )}
      {work.months.flatMap((month) => [
        month.unexplained !== 0 && <Unexplained key={`${month.year}-${month.month}-new`} month={month} onPick={setPicking} />,
        month.waiting.length > 0 && <Waiting key={`${month.year}-${month.month}`} month={month} follows={follows} />,
      ])}
      {work.early.length > 0 && (
        <div className="px-4 py-4">
          <p className="text-sm font-medium text-ink">รอลงไฟล์ปีใหม่ {work.early.length} ดีล {formatFullCurrency(sumValue(work.early))}</p>
          <p className="text-[13px] text-ink-3">แอพยังไม่ได้อ่านไฟล์ของปีใหม่ เชื่อมไฟล์แล้วจะบอกเลขที่ต้องพิมพ์</p>
        </div>
      )}
      <SheetPickDialog month={picking} onClose={() => setPicking(null)} onAdd={(sale) => { setPicking(null); setAdding(sale); }} />
      {adding && <QuickWinModal open initial={adding} onOpenChange={(open) => !open && setAdding(null)} />}
    </section>
  );
}
